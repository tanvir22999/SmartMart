import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';

// Runs only against a throwaway database, never against DATABASE_URL.
const testDatabase = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabase)('Catalogue matching FR-ADD-001 (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  let storageDir: string;
  const password = 'Test-Password-123';
  const emails: string[] = [];
  const productIds: string[] = [];
  const tag = `zq${randomInt(100000, 999999)}`;
  let categoryId: string;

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
    categoryId = (await prisma.category.findFirst({ where: { slug: 'grocery' } })).id;
  });

  afterAll(async () => {
    // Listings, inventory and shops are removed with the users' data where cascades exist.
    const users = await prisma?.user.findMany({ where: { email: { in: emails } }, select: { id: true } });
    const ids = (users ?? []).map((u: { id: string }) => u.id);
    const shops = await prisma?.shop.findMany({ where: { sellerId: { in: ids } }, select: { id: true } });
    const shopIds = (shops ?? []).map((s: { id: string }) => s.id);
    // Stock history is append-only by design, so test rows are left in the disposable DB.
    await prisma.$executeRaw`UPDATE "Listing" SET "status"='ARCHIVED' WHERE "shopId" = ANY(${shopIds}::uuid[])`;
    await app?.close();
    await rm(storageDir, { recursive: true, force: true });
  });

  const http = () => request(app.getHttpServer());

  async function user(role: 'CUSTOMER' | 'ADMIN' = 'CUSTOMER') {
    const n = randomInt(10_000_000, 99_999_999);
    const email = `e2e-c-${n}-${Date.now()}@example.test`;
    emails.push(email);
    const created = await prisma.user.create({
      data: {
        name: 'E2E User', email, phone: `+88018${n}`, passwordHash: await hash(password),
        status: 'ACTIVE', emailVerifiedAt: new Date(), phoneVerifiedAt: new Date(),
        roles: { create: { role } },
      },
    });
    const login = await http().post('/api/v1/auth/login').send({ identifier: email, password }).expect(200);
    return { id: created.id, auth: `Bearer ${login.body.accessToken}` };
  }

  /** A business whose shop is verified and visible. */
  async function seller(approved = true, lat = 23.87, lng = 90.4) {
    const u = await user();
    await http().post('/api/v1/seller/business').set('Authorization', u.auth).send({
      ownerName: 'Owner', businessName: `Shop ${tag} ${randomInt(1_000_000)}`, businessEmail: 'shop@example.test',
      businessPhone: '01712345678', addressLine: '1 Road', district: 'Dhaka', area: 'Uttara',
      latitude: lat, longitude: lng, categoryId, acceptAgreement: true,
    }).expect(201);
    const shop = await prisma.shop.findFirst({ where: { sellerId: u.id }, include: { branches: true } });
    if (approved) {
      await prisma.sellerProfile.update({ where: { userId: u.id }, data: { status: 'APPROVED' } });
      await prisma.shop.update({ where: { id: shop.id }, data: { status: 'ACTIVE' } });
      await prisma.shopBranch.updateMany({ where: { shopId: shop.id }, data: { status: 'ACTIVE' } });
    }
    return { ...u, shopId: shop.id, branchId: shop.branches[0].id };
  }

  const match = (s: { auth: string }, query: Record<string, string>) =>
    http().get('/api/v1/seller/catalog/match').set('Authorization', s.auth).query(query);

  async function product(nameEn: string, extra: Record<string, unknown> = {}, variants: { key: string; gtin?: string }[] = [{ key: 'default' }]) {
    const created = await prisma.product.create({
      data: {
        categoryId, nameEn, status: 'ACTIVE', ...extra,
        variants: { create: variants.map((v) => ({ variantKey: v.key, gtin: v.gtin ?? null, attributes: {} })) },
      },
      include: { variants: true },
    });
    productIds.push(created.id);
    return created as { id: string; variants: { id: string; variantKey: string }[] };
  }

  const gtin = () => String(randomInt(10_000_000_000, 99_999_999_999)) + String(randomInt(100, 999));

  it('requires a business account, a name or a gtin, and a well-formed gtin', async () => {
    const customer = await user();
    const s = await seller();
    await http().get('/api/v1/seller/catalog/match').query({ name: 'x' }).expect(401);
    await match(customer, { name: 'x' }).expect(403);
    await match(s, {}).expect(400);
    await match(s, { gtin: '12ab' }).expect(400);
  });

  it('returns an exact match only for a known identifier and never for a missing one', async () => {
    const s = await seller();
    const code = gtin();
    const a15 = await product(`${tag} Samsung Galaxy A15`, {}, [{ key: '128GB', gtin: code }, { key: '256GB' }]);

    const hit = await match(s, { gtin: code }).expect(200);
    expect(hit.body.exact).toBe(true);
    expect(hit.body.candidates).toHaveLength(1);
    expect(hit.body.candidates[0].id).toBe(a15.id);
    expect(hit.body.candidates[0].variants).toHaveLength(1);
    expect(hit.body.candidates[0].variants[0].id).toBe(a15.variants.find((v) => v.variantKey === '128GB')!.id);

    const miss = await match(s, { gtin: gtin() }).expect(200);
    expect(miss.body).toEqual({ exact: false, candidates: [] });
  });

  it('suggests the equivalent product for the SRS name variants but never reports an exact match by name', async () => {
    const s = await seller();
    const a15 = await product(`${tag} Samsung Galaxy A15`, {}, [{ key: '128GB' }, { key: '256GB' }]);
    for (const query of [`${tag} Samsung Galaxy A15`, `${tag} Samsung A15`, `${tag} Galaxy A15`]) {
      const res = await match(s, { name: query }).expect(200);
      expect(res.body.exact).toBe(false);
      expect(res.body.candidates.map((c: { id: string }) => c.id)).toContain(a15.id);
    }
  });

  it('keeps different models, storage sizes and accessories apart and lists variants separately', async () => {
    const s = await seller();
    const a15 = await product(`${tag} Phoenix Phone A15`, {}, [{ key: '128GB' }, { key: '256GB' }]);
    const a25 = await product(`${tag} Phoenix Phone A25`, {}, [{ key: '128GB' }]);
    const caseProduct = await product(`${tag} Phoenix Phone A15 Back Case`, {}, [{ key: 'default' }]);

    const res = await match(s, { name: `${tag} Phoenix Phone A25` }).expect(200);
    const ids: string[] = res.body.candidates.map((c: { id: string }) => c.id);
    expect(res.body.exact).toBe(false);
    expect(ids[0]).toBe(a25.id);

    const a15res = await match(s, { name: `${tag} Phoenix Phone A15` }).expect(200);
    const found = a15res.body.candidates.find((c: { id: string }) => c.id === a15.id);
    expect(found.variants.map((v: { variantKey: string }) => v.variantKey).sort()).toEqual(['128GB', '256GB']);
    expect(new Set(found.variants.map((v: { id: string }) => v.id)).size).toBe(2);
    // The accessory is a different product with its own id; it is never folded into the phone.
    const accessory = a15res.body.candidates.find((c: { id: string }) => c.id === caseProduct.id);
    if (accessory) expect(accessory.variants.map((v: { id: string }) => v.id)).not.toContain(a15.variants[0].id);
  });

  it('is read-only: matching creates and links nothing', async () => {
    const s = await seller();
    await product(`${tag} Readonly Gadget`);
    const count = async () => [await prisma.product.count(), await prisma.productVariant.count(), await prisma.listing.count()];
    const before = await count();
    await match(s, { name: `${tag} Readonly Gadget` }).expect(200);
    await match(s, { name: `${tag} Readonly Gadget Pro` }).expect(200);
    expect(await count()).toEqual(before);
  });

  it('never suggests pending proposals, products of inactive or restricted categories, or other-category products when filtered', async () => {
    const s = await seller();
    const restricted = await prisma.category.create({
      data: { nameEn: `${tag} Restricted`, nameBn: `${tag} বিধিনিষেধ`, slug: `${tag}-restricted`, isRestricted: true },
    });
    const inactive = await prisma.category.create({
      data: { nameEn: `${tag} Inactive`, nameBn: `${tag} নিষ্ক্রিয়`, slug: `${tag}-inactive`, isActive: false },
    });

    const visible = await product(`${tag} Zephyr Speaker`);
    const pending = await product(`${tag} Zephyr Speaker Pending`, { status: 'PENDING' });
    const inRestricted = await product(`${tag} Zephyr Speaker Restricted`, { categoryId: restricted.id });
    const inInactive = await product(`${tag} Zephyr Speaker Inactive`, { categoryId: inactive.id });

    const res = await match(s, { name: `${tag} Zephyr Speaker` }).expect(200);
    const ids: string[] = res.body.candidates.map((c: { id: string }) => c.id);
    expect(ids).toContain(visible.id);
    for (const hidden of [pending.id, inRestricted.id, inInactive.id]) expect(ids).not.toContain(hidden);

    const filtered = await match(s, { name: `${tag} Zephyr Speaker`, categoryId: restricted.id }).expect(200);
    expect(filtered.body.candidates).toEqual([]);

    const code = gtin();
    await product(`${tag} Zephyr Hidden Gtin`, { categoryId: restricted.id }, [{ key: 'default', gtin: code }]);
    expect((await match(s, { gtin: code }).expect(200)).body).toEqual({ exact: false, candidates: [] });
  });

  it('limits the candidate list to ten', async () => {
    const s = await seller();
    for (let i = 0; i < 12; i += 1) await product(`${tag} Limit Widget ${i}`);
    const res = await match(s, { name: `${tag} Limit Widget` }).expect(200);
    expect(res.body.candidates.length).toBeLessThanOrEqual(10);
  });
});
