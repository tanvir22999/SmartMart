import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';

// FR-ADM-010 / FR-ADM-011. Runs only against a throwaway database, never against DATABASE_URL.
const testDatabase = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabase)('Admin category, brand and attribute management (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  let storageDir: string;
  const password = 'Test-Password-123';
  const emails: string[] = [];
  const tag = `am${randomInt(100000, 999999)}`;
  let admin: { id: string; auth: string };
  let customer: { id: string; auth: string };

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), 'smartmart-e2e-'));
    process.env.STORAGE_DIR = storageDir;
    process.env.DATABASE_URL = testDatabase;
    process.env.JWT_ACCESS_SECRET = 'e2e-access-secret-only';
    process.env.JWT_REFRESH_SECRET = 'e2e-refresh-secret-only';
    process.env.LOGIN_ATTEMPT_SECRET = 'e2e-login-attempt-secret-1234567890';
    const { AppModule } = await import('../src/app.module.js');
    const { configureApp } = await import('../src/configure-app.js');
    const { PrismaService } = await import('../src/prisma/prisma.service.js');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    admin = await user('ADMIN');
    customer = await user('CUSTOMER');
  });

  afterAll(async () => {
    await app?.close();
    await rm(storageDir, { recursive: true, force: true });
  });

  const http = () => request(app.getHttpServer());
  const api = (path: string) => `/api/v1/admin${path}`;
  const as = (u: { auth: string }) => ({ Authorization: u.auth });

  async function user(role: 'CUSTOMER' | 'ADMIN') {
    const n = randomInt(10_000_000, 99_999_999);
    const email = `e2e-am-${n}-${Date.now()}@example.test`;
    emails.push(email);
    const created = await prisma.user.create({
      data: {
        name: 'E2E User', email, phone: `+88018${n}`, passwordHash: await hash(password),
        status: 'ACTIVE', emailVerifiedAt: new Date(), phoneVerifiedAt: new Date(),
        roles: { create: { role } },
      },
    });
    const login = await http().post('/api/v1/auth/login').send({ identifier: email, password }).expect(200);
    return { id: created.id as string, auth: `Bearer ${login.body.accessToken}` };
  }

  let seq = 0;
  async function category(parentId?: string, extra: object = {}) {
    seq += 1;
    const res = await http().post(api('/categories')).set(as(admin)).send({
      nameEn: `Cat ${tag} ${seq}`, nameBn: `ক্যাট ${seq}`, slug: `${tag}-c${seq}`, parentId, ...extra,
    }).expect(201);
    return res.body as { id: string; parentId: string | null; sortOrder: number };
  }

  async function product(categoryId: string, brandId?: string, attributes: object = {}) {
    return prisma.product.create({
      data: {
        categoryId, brandId, nameEn: `P ${tag} ${++seq}`, status: 'ACTIVE', attributes,
        variants: { create: { variantKey: 'default', attributes: {} } },
      },
    });
  }

  describe('authorization', () => {
    const routes: Array<[string, string, object?]> = [
      ['get', '/categories'], ['get', '/brands'], ['post', '/categories/reorder', { orderedIds: [] }],
      ['post', '/brands/00000000-0000-4000-8000-000000000000/merge', { targetId: '00000000-0000-4000-8000-000000000001' }],
      ['get', '/categories/00000000-0000-4000-8000-000000000000/attributes'],
      ['patch', '/attributes/00000000-0000-4000-8000-000000000000', { labelEn: 'x' }],
      ['delete', '/attributes/00000000-0000-4000-8000-000000000000'],
      ['patch', '/brands/00000000-0000-4000-8000-000000000000', { name: 'x' }],
      ['post', '/categories/00000000-0000-4000-8000-000000000000/move-products', { targetCategoryId: '00000000-0000-4000-8000-000000000001' }],
    ];
    it.each(routes)('rejects anonymous callers on %s %s with 401', async (method, path, body) => {
      await (http() as any)[method](api(path)).send(body).expect(401);
    });
    it.each(routes)('rejects a non-admin on %s %s with 403', async (method, path, body) => {
      await (http() as any)[method](api(path)).set(as(customer)).send(body).expect(403);
    });
  });

  describe('categories (FR-ADM-010)', () => {
    it('lists every category with usage counts, including inactive ones', async () => {
      const c = await category();
      await http().patch(api(`/categories/${c.id}`)).set(as(admin)).send({ isActive: false }).expect(200);
      await product(c.id);
      const rows = (await http().get(api('/categories')).set(as(admin)).expect(200)).body;
      const row = rows.find((r: { id: string }) => r.id === c.id);
      expect(row).toMatchObject({ isActive: false, productCount: 1, childCount: 0, deletable: false });
    });

    it('moves a category, enforcing the depth limit and refusing cycles', async () => {
      const a = await category();
      const b = await category(a.id);
      const c = await category(b.id);
      const d = await category();
      const e = await category();
      const f = await category(e.id);
      await http().patch(api(`/categories/${a.id}`)).set(as(admin)).send({ parentId: c.id }).expect(400); // cycle
      await http().patch(api(`/categories/${a.id}`)).set(as(admin)).send({ parentId: a.id }).expect(400);
      await http().patch(api(`/categories/${e.id}`)).set(as(admin)).send({ parentId: c.id }).expect(400); // e+f would be level 4/5
      await http().patch(api(`/categories/${d.id}`)).set(as(admin)).send({ parentId: '00000000-0000-4000-8000-000000000000' }).expect(400);
      await http().patch(api(`/categories/${d.id}`)).set(as(admin)).send({ parentId: b.id }).expect(200);
      const moved = await prisma.category.findUnique({ where: { id: d.id } });
      expect(moved.parentId).toBe(b.id);
      await http().patch(api(`/categories/${f.id}`)).set(as(admin)).send({ parentId: null }).expect(200);
      expect((await prisma.category.findUnique({ where: { id: f.id } })).parentId).toBeNull();
      const audit = await prisma.auditLog.findFirst({ where: { entityId: d.id, action: 'CATEGORY_MOVE' } });
      expect(audit).toBeTruthy();
      expect(audit.actorId).toBe(admin.id);
    });

    it('refuses to move under an inactive or restricted parent', async () => {
      const inactive = await category();
      const restricted = await category(undefined, { isRestricted: true });
      const x = await category();
      await http().patch(api(`/categories/${inactive.id}`)).set(as(admin)).send({ isActive: false }).expect(200);
      await http().patch(api(`/categories/${x.id}`)).set(as(admin)).send({ parentId: inactive.id }).expect(400);
      await http().patch(api(`/categories/${x.id}`)).set(as(admin)).send({ parentId: restricted.id }).expect(400);
    });

    it('reorders siblings atomically and rejects incomplete or foreign lists', async () => {
      const parent = await category();
      const [x, y, z] = [await category(parent.id), await category(parent.id), await category(parent.id)];
      const other = await category();
      await http().post(api('/categories/reorder')).set(as(admin)).send({ parentId: parent.id, orderedIds: [x.id, y.id] }).expect(400);
      await http().post(api('/categories/reorder')).set(as(admin)).send({ parentId: parent.id, orderedIds: [x.id, y.id, other.id] }).expect(400);
      await http().post(api('/categories/reorder')).set(as(admin)).send({ parentId: parent.id, orderedIds: [z.id, x.id, y.id] }).expect(200);
      const rows = await prisma.category.findMany({ where: { parentId: parent.id }, orderBy: { sortOrder: 'asc' } });
      expect(rows.map((r: { id: string }) => r.id)).toEqual([z.id, x.id, y.id]);
      const unchanged = await prisma.category.findMany({ where: { parentId: parent.id }, orderBy: { id: 'asc' } });
      expect(unchanged.length).toBe(3);
    });

    it('refuses hard delete of a used category, moves its products, then allows deactivation', async () => {
      const source = await category();
      const target = await category();
      await product(source.id);
      await product(source.id);
      await http().delete(api(`/categories/${source.id}`)).set(as(admin)).expect(409);
      await http().post(api(`/categories/${source.id}/move-products`)).set(as(admin)).send({ targetCategoryId: source.id }).expect(400);
      const res = await http().post(api(`/categories/${source.id}/move-products`)).set(as(admin)).send({ targetCategoryId: target.id }).expect(200);
      expect(res.body.moved).toBe(2);
      expect(await prisma.product.count({ where: { categoryId: source.id } })).toBe(0);
      expect(await prisma.product.count({ where: { categoryId: target.id } })).toBe(2);
      await http().delete(api(`/categories/${source.id}`)).set(as(admin)).expect(204);
      expect(await prisma.auditLog.count({ where: { entityId: source.id, action: 'CATEGORY_PRODUCTS_MOVE' } })).toBe(1);
    });

    it('does not move products to a non-leaf, restricted or attribute-incompatible category', async () => {
      const source = await category();
      const parent = await category();
      await category(parent.id);
      const restricted = await category(undefined, { isRestricted: true });
      const strict = await category();
      await product(source.id);
      await http().post(api(`/categories/${source.id}/move-products`)).set(as(admin)).send({ targetCategoryId: parent.id }).expect(400);
      await http().post(api(`/categories/${source.id}/move-products`)).set(as(admin)).send({ targetCategoryId: restricted.id }).expect(400);
      await http().put(api(`/categories/${strict.id}/attributes`)).set(as(admin)).send({
        attributes: [{ key: 'weight', labelEn: 'Weight', labelBn: 'ওজন', dataType: 'NUMBER', unit: 'kg', isRequired: true }],
      }).expect(200);
      await http().post(api(`/categories/${source.id}/move-products`)).set(as(admin)).send({ targetCategoryId: strict.id }).expect(409);
      expect(await prisma.product.count({ where: { categoryId: source.id } })).toBe(1);
    });

    it('validates input', async () => {
      await http().post(api('/categories/reorder')).set(as(admin)).send({ orderedIds: ['not-a-uuid'] }).expect(400);
      await http().patch(api('/categories/not-a-uuid')).set(as(admin)).send({}).expect(400);
      await http().patch(api(`/categories/${(await category()).id}`)).set(as(admin)).send({ parentId: 'nope' }).expect(400);
    });
  });

  describe('brands (FR-ADM-011)', () => {
    const brand = async (name: string) => (await http().post(api('/brands')).set(as(admin)).send({ name: `${tag}${name}` }).expect(201)).body;

    it('lists brands with product counts and searches by name', async () => {
      const b = await brand('Alpha');
      await product((await category()).id, b.id);
      const rows = (await http().get(api(`/brands?q=${tag}alp`)).set(as(admin)).expect(200)).body;
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ id: b.id, productCount: 1, isActive: true });
    });

    it('edits and deactivates a brand, rejecting duplicate names', async () => {
      const a = await brand('Beta');
      const b = await brand('Gamma');
      await http().patch(api(`/brands/${b.id}`)).set(as(admin)).send({ name: a.name }).expect(409);
      await http().patch(api(`/brands/${b.id}`)).set(as(admin)).send({ name: `${tag}Gamma2`, nameBn: 'গামা', isActive: false }).expect(200);
      expect(await prisma.brand.findUnique({ where: { id: b.id } })).toMatchObject({ name: `${tag}Gamma2`, isActive: false });
      await http().patch(api('/brands/00000000-0000-4000-8000-000000000000')).set(as(admin)).send({ name: 'x' }).expect(404);
      expect(await prisma.auditLog.count({ where: { entityId: b.id, action: 'BRAND_UPDATE' } })).toBe(1);
    });

    it('merges brands: all products move, the source is removed and the merge is audited', async () => {
      const source = await brand('Dup');
      const target = await brand('Main');
      const cat = (await category()).id;
      await product(cat, source.id);
      await product(cat, source.id);
      await product(cat, target.id);
      const res = await http().post(api(`/brands/${source.id}/merge`)).set(as(admin)).send({ targetId: target.id }).expect(200);
      expect(res.body.movedProducts).toBe(2);
      expect(await prisma.product.count({ where: { brandId: source.id } })).toBe(0);
      expect(await prisma.product.count({ where: { brandId: target.id } })).toBe(3);
      expect(await prisma.brand.findUnique({ where: { id: source.id } })).toBeNull();
      const audit = await prisma.auditLog.findFirst({ where: { entityId: source.id, action: 'BRAND_MERGE' } });
      expect(audit.actorId).toBe(admin.id);
      expect(audit.after).toMatchObject({ mergedInto: target.id, movedProducts: 2 });
    });

    it('rejects merging into itself, a missing brand or an inactive brand', async () => {
      const a = await brand('Eps');
      const b = await brand('Zeta');
      await http().post(api(`/brands/${a.id}/merge`)).set(as(admin)).send({ targetId: a.id }).expect(400);
      await http().post(api(`/brands/${a.id}/merge`)).set(as(admin)).send({ targetId: '00000000-0000-4000-8000-000000000000' }).expect(400);
      await http().post(api('/brands/00000000-0000-4000-8000-000000000000/merge')).set(as(admin)).send({ targetId: a.id }).expect(404);
      await http().patch(api(`/brands/${b.id}`)).set(as(admin)).send({ isActive: false }).expect(200);
      await http().post(api(`/brands/${a.id}/merge`)).set(as(admin)).send({ targetId: b.id }).expect(400);
      expect(await prisma.brand.findUnique({ where: { id: a.id } })).not.toBeNull();
    });

    it('lets only one of two simultaneous merges of the same source win, leaving no orphans', async () => {
      const source = await brand('Race');
      const t1 = await brand('RaceA');
      const t2 = await brand('RaceB');
      const cat = (await category()).id;
      await product(cat, source.id);
      const results = await Promise.all([
        http().post(api(`/brands/${source.id}/merge`)).set(as(admin)).send({ targetId: t1.id }),
        http().post(api(`/brands/${source.id}/merge`)).set(as(admin)).send({ targetId: t2.id }),
      ]);
      expect(results.filter((r) => r.status === 200)).toHaveLength(1);
      expect(results.filter((r) => r.status !== 200).every((r) => [404, 409].includes(r.status))).toBe(true);
      expect(await prisma.product.count({ where: { brandId: source.id } })).toBe(0);
      expect((await prisma.product.count({ where: { brandId: { in: [t1.id, t2.id] } } }))).toBe(1);
    });
  });

  describe('attributes (FR-ADM-011)', () => {
    const attr = (extra: object = {}) => ({ key: 'color', labelEn: 'Color', labelBn: 'রং', dataType: 'TEXT', ...extra });

    it('creates, lists, edits and deletes an attribute with type and unit', async () => {
      const c = await category();
      const created = (await http().post(api(`/categories/${c.id}/attributes`)).set(as(admin))
        .send(attr({ key: 'weight', dataType: 'NUMBER', unit: 'kg', isRequired: true })).expect(201)).body;
      expect(created).toMatchObject({ key: 'weight', dataType: 'NUMBER', unit: 'kg', isRequired: true });
      await http().post(api(`/categories/${c.id}/attributes`)).set(as(admin)).send(attr({ key: 'weight' })).expect(409);
      expect((await http().get(api(`/categories/${c.id}/attributes`)).set(as(admin)).expect(200)).body).toHaveLength(1);
      const edited = (await http().patch(api(`/attributes/${created.id}`)).set(as(admin))
        .send({ labelEn: 'Net weight', unit: 'g', isRequired: false }).expect(200)).body;
      expect(edited).toMatchObject({ key: 'weight', labelEn: 'Net weight', unit: 'g', isRequired: false });
      const cleared = (await http().patch(api(`/attributes/${created.id}`)).set(as(admin)).send({ unit: '' }).expect(200)).body;
      expect(cleared.unit).toBeNull();
      await http().delete(api(`/attributes/${created.id}`)).set(as(admin)).expect(204);
      await http().delete(api(`/attributes/${created.id}`)).set(as(admin)).expect(404);
      for (const action of ['ATTRIBUTE_CREATE', 'ATTRIBUTE_UPDATE', 'ATTRIBUTE_DELETE']) {
        expect(await prisma.auditLog.count({ where: { entityId: created.id, action } })).toBeGreaterThan(0);
      }
    });

    it('validates key, type and category', async () => {
      const c = await category();
      await http().post(api(`/categories/${c.id}/attributes`)).set(as(admin)).send(attr({ key: 'Bad Key' })).expect(400);
      await http().post(api(`/categories/${c.id}/attributes`)).set(as(admin)).send(attr({ dataType: 'DATE' })).expect(400);
      await http().post(api(`/categories/${c.id}/attributes`)).set(as(admin)).send(attr({ unit: 'x'.repeat(13) })).expect(400);
      await http().post(api('/categories/00000000-0000-4000-8000-000000000000/attributes')).set(as(admin)).send(attr()).expect(404);
      await http().get(api('/categories/00000000-0000-4000-8000-000000000000/attributes')).set(as(admin)).expect(404);
    });

    it('protects attributes that products already use', async () => {
      const c = await category();
      const created = (await http().post(api(`/categories/${c.id}/attributes`)).set(as(admin)).send(attr()).expect(201)).body;
      await product(c.id, undefined, { color: 'red' });
      await http().patch(api(`/attributes/${created.id}`)).set(as(admin)).send({ dataType: 'NUMBER' }).expect(409);
      await http().patch(api(`/attributes/${created.id}`)).set(as(admin)).send({ isVariant: true }).expect(409);
      await http().patch(api(`/attributes/${created.id}`)).set(as(admin)).send({ labelEn: 'Colour' }).expect(200);
      await http().delete(api(`/attributes/${created.id}`)).set(as(admin)).expect(409);
      expect(await prisma.attribute.findUnique({ where: { id: created.id } })).not.toBeNull();
    });

    it('enforces the 40-attribute limit', async () => {
      const c = await category();
      await prisma.attribute.createMany({
        data: Array.from({ length: 40 }, (_, i) => ({ categoryId: c.id, key: `k${i}`, labelEn: 'K', labelBn: 'কে', dataType: 'TEXT' })),
      });
      await http().post(api(`/categories/${c.id}/attributes`)).set(as(admin)).send(attr()).expect(400);
    });
  });
});
