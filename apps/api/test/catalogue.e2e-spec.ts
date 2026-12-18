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

describe.skipIf(!testDatabase)('Catalogue and listings (e2e)', () => {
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

  async function catalogProduct(nameEn: string, nameBn?: string) {
    const product = await prisma.product.create({
      data: { categoryId, nameEn, nameBn, status: 'ACTIVE', variants: { create: { variantKey: 'default', attributes: {} } } },
      include: { variants: true },
    });
    productIds.push(product.id);
    return { productId: product.id as string, variantId: product.variants[0].id as string };
  }

  const list = (s: { auth: string; branchId: string }, variantId: string, extra: object = {}) =>
    http().post('/api/v1/seller/listings').set('Authorization', s.auth).send({
      variantId, condition: 'NEW', regularPrice: 1000, stock: [{ branchId: s.branchId, quantity: 5 }], ...extra,
    });

  it('requires a business account to manage listings', async () => {
    const customer = await user();
    await http().get('/api/v1/seller/listings').expect(401);
    await http().get('/api/v1/seller/listings').set('Authorization', customer.auth).expect(403);
  });

  it('publishes a listing with stock and price history, and hides purchase cost publicly', async () => {
    const s = await seller();
    const { variantId, productId } = await catalogProduct(`${tag} Miniket Rice 5kg`, 'মিনিকেট চাল');
    const res = await list(s, variantId, { purchaseCost: 700, salePrice: 900 }).expect(201);
    expect(res.body.published).toBe(true);
    expect(res.body.listing.stock[0]).toMatchObject({ onHand: 5, available: 5 });
    expect(res.body.listing.effectivePrice).toBe(900);

    const history = await prisma.priceHistory.count({ where: { listingId: res.body.listing.id } });
    expect(history).toBe(1);
    const movements = await prisma.stockMovement.count({ where: { inventory: { listingId: res.body.listing.id }, type: 'OPENING' } });
    expect(movements).toBe(1);

    const offers = await http().get(`/api/v1/products/${productId}/offers`).expect(200);
    expect(JSON.stringify(offers.body)).not.toContain('purchaseCost');
    expect(JSON.stringify(offers.body)).not.toContain('700');
    const product = await http().get(`/api/v1/products/${productId}`).expect(200);
    expect(JSON.stringify(product.body)).not.toContain('purchaseCost');
  });

  it('validates input and rejects duplicates, foreign branches and bad prices', async () => {
    const s = await seller();
    const other = await seller();
    const { variantId } = await catalogProduct(`${tag} Validation Item`);
    await list(s, variantId, { regularPrice: 0 }).expect(400);
    await list(s, variantId, { salePrice: 1500 }).expect(422);
    await list(s, variantId, { stock: [{ branchId: other.branchId, quantity: 1 }] }).expect(400);
    await http().post('/api/v1/seller/listings').set('Authorization', s.auth).send({ condition: 'NEW', regularPrice: 5 }).expect(400);
    await list(s, variantId).expect(201);
    await list(s, variantId).expect(409);
  });

  it('keeps a listing as draft until the seller is verified', async () => {
    const s = await seller(false);
    const { variantId, productId } = await catalogProduct(`${tag} Unverified Item`);
    const res = await list(s, variantId).expect(201);
    expect(res.body.published).toBe(false);
    expect(res.body.notPublishedReason).toBe('SELLER_NOT_VERIFIED');
    const offers = await http().get(`/api/v1/products/${productId}/offers`).expect(200);
    expect(offers.body.items).toHaveLength(0);
    await http().post(`/api/v1/seller/listings/${res.body.listing.id}/status`).set('Authorization', s.auth).send({ active: true }).expect(409);
  });

  it('hides the listing of one seller from another and returns 404', async () => {
    const a = await seller();
    const b = await seller();
    const { variantId } = await catalogProduct(`${tag} Ownership Item`);
    const id = (await list(a, variantId).expect(201)).body.listing.id;
    await http().get(`/api/v1/seller/listings/${id}`).set('Authorization', b.auth).expect(404);
    await http().patch(`/api/v1/seller/listings/${id}`).set('Authorization', b.auth).send({ regularPrice: 1 }).expect(404);
    await http().post(`/api/v1/seller/listings/${id}/status`).set('Authorization', b.auth).send({ active: false }).expect(404);
    await http().delete(`/api/v1/seller/listings/${id}`).set('Authorization', b.auth).expect(404);
    const mine = await http().get('/api/v1/seller/listings').set('Authorization', b.auth).expect(200);
    expect(mine.body.items).toHaveLength(0);
  });

  it('records a price change, hides inactive and archived listings', async () => {
    const s = await seller();
    const { variantId, productId } = await catalogProduct(`${tag} Lifecycle Item`);
    const id = (await list(s, variantId).expect(201)).body.listing.id;
    await http().patch(`/api/v1/seller/listings/${id}`).set('Authorization', s.auth).send({ regularPrice: 1200 }).expect(200);
    await http().patch(`/api/v1/seller/listings/${id}`).set('Authorization', s.auth).send({ title: 'New title' }).expect(200);
    expect(await prisma.priceHistory.count({ where: { listingId: id } })).toBe(2);

    const visible = async () => (await http().get(`/api/v1/products/${productId}/offers`).expect(200)).body;
    const count = async () => { const b = await visible(); return b.items.length; };
    expect(await count()).toBe(1);
    await http().post(`/api/v1/seller/listings/${id}/status`).set('Authorization', s.auth).send({ active: false }).expect(200);
    expect(await count()).toBe(0);
    await http().post(`/api/v1/seller/listings/${id}/status`).set('Authorization', s.auth).send({ active: true }).expect(200);
    expect(await count()).toBe(1);
    await http().delete(`/api/v1/seller/listings/${id}`).set('Authorization', s.auth).expect(204);
    expect(await count()).toBe(0);
    await http().get(`/api/v1/seller/listings/${id}`).set('Authorization', s.auth).expect(404);
  });

  it('refuses to archive a listing with open reservations', async () => {
    const s = await seller();
    const { variantId } = await catalogProduct(`${tag} Reserved Item`);
    const id = (await list(s, variantId).expect(201)).body.listing.id;
    await prisma.inventory.updateMany({ where: { listingId: id }, data: { reserved: 1 } });
    await http().delete(`/api/v1/seller/listings/${id}`).set('Authorization', s.auth).expect(409);
  });

  it('searches in English, Bangla, by synonym and with a typo', async () => {
    const s = await seller();
    const { variantId, productId } = await catalogProduct(`${tag} Basmati Rice`, `${tag} বাসমতি চাল`);
    await list(s, variantId).expect(201);
    const ids = async (q: string) => (await http().get('/api/v1/search/products').query({ q }).expect(200)).body;
    const has = (body: any) => JSON.stringify(body).includes(productId);
    expect(has(await ids(`${tag} basmati`))).toBe(true);
    expect(has(await ids(`${tag} বাসমতি`))).toBe(true);
    expect(has(await ids(`${tag} basmatti`))).toBe(true);
    expect(has(await ids(`${tag} nonexistent`))).toBe(false);
  });

  it('validates search parameters', async () => {
    await http().get('/api/v1/search/products').query({ minPrice: -1 }).expect(400);
    await http().get('/api/v1/search/products').query({ lat: 200, lng: 10 }).expect(400);
    await http().get('/api/v1/search/products').query({ sort: 'bogus' }).expect(400);
    await http().get('/api/v1/search/products').query({ pageSize: 500 }).expect(400);
  });

  it('filters by price, in-stock, and ranks offers with labels', async () => {
    const near = await seller(true, 23.8103, 90.4125);
    const far = await seller(true, 23.99, 90.9);
    const { variantId, productId } = await catalogProduct(`${tag} Compare Phone`);
    await list(near, variantId, { regularPrice: 1000 }).expect(201);
    await list(far, variantId, { regularPrice: 900 }).expect(201);
    const out = await seller();
    await list(out, variantId, { regularPrice: 100, stock: [{ branchId: out.branchId, quantity: 0 }] }).expect(201);

    const offers = (await http().get(`/api/v1/products/${productId}/offers`).query({ lat: 23.8103, lng: 90.4125 }).expect(200)).body;
    const rows: any[] = offers.items;
    const cheapest = rows.find((r) => r.labels?.includes('CHEAPEST'));
    expect(cheapest.price ?? cheapest.effectivePrice).toBe(900);

    const priced = await http().get('/api/v1/search/products').query({ q: `${tag} compare`, minPrice: 950 }).expect(200);
    expect(JSON.stringify(priced.body)).toContain(productId);
    const none = await http().get('/api/v1/search/products').query({ q: `${tag} compare`, minPrice: 5000 }).expect(200);
    expect(JSON.stringify(none.body)).not.toContain(productId);
  });

  it('compares 2 to 4 listings and rejects other counts', async () => {
    const a = await seller();
    const b = await seller();
    const p1 = await catalogProduct(`${tag} Cmp One`);
    const p2 = await catalogProduct(`${tag} Cmp Two`);
    const l1 = (await list(a, p1.variantId).expect(201)).body.listing.id;
    const l2 = (await list(b, p2.variantId).expect(201)).body.listing.id;
    const ok = await http().post('/api/v1/compare').send({ listingIds: [l1, l2] }).expect(200);
    expect(JSON.stringify(ok.body)).not.toContain('purchaseCost');
    await http().post('/api/v1/compare').send({ listingIds: [l1] }).expect(400);
    await http().post('/api/v1/compare').send({ listingIds: ['x', 'y'] }).expect(400);
  });

  it('lets a seller propose a product that only appears after admin approval', async () => {
    const s = await seller();
    const admin = await user('ADMIN');
    const res = await http().post('/api/v1/seller/listings').set('Authorization', s.auth).send({
      newProduct: { nameEn: `${tag} Proposed Item`, categoryId }, condition: 'NEW', regularPrice: 50,
      stock: [{ branchId: s.branchId, quantity: 2 }],
    }).expect(201);
    expect(res.body.published).toBe(false);
    expect(res.body.notPublishedReason).toBe('PRODUCT_PENDING_APPROVAL');
    const productId = res.body.listing.variant.product.id;
    productIds.push(productId);

    const search = async () => JSON.stringify((await http().get('/api/v1/search/products').query({ q: `${tag} proposed` }).expect(200)).body);
    expect(await search()).not.toContain(productId);

    const customer = await user();
    await http().get('/api/v1/admin/products').set('Authorization', customer.auth).expect(403);
    await http().post(`/api/v1/admin/products/${productId}/decision`).set('Authorization', s.auth).send({ decision: 'APPROVE' }).expect(403);
    const queue = await http().get('/api/v1/admin/products').set('Authorization', admin.auth).expect(200);
    expect(JSON.stringify(queue.body)).toContain(productId);
    await http().post(`/api/v1/admin/products/${productId}/decision`).set('Authorization', admin.auth).send({ decision: 'REJECT' }).expect(400);
    await http().post(`/api/v1/admin/products/${productId}/decision`).set('Authorization', admin.auth).send({ decision: 'APPROVE' }).expect(200);
    await http().post(`/api/v1/admin/products/${productId}/decision`).set('Authorization', admin.auth).send({ decision: 'APPROVE' }).expect(409);
    expect(await prisma.auditLog.count({ where: { entityId: productId, action: 'PRODUCT_ACTIVE' } })).toBe(1);

    await http().post(`/api/v1/seller/listings/${res.body.listing.id}/status`).set('Authorization', s.auth).send({ active: true }).expect(200);
    expect(await search()).toContain(productId);
  });

  it('manages brands, categories and attributes as an admin only', async () => {
    const admin = await user('ADMIN');
    const s = await seller();
    const slug = `${tag}-cat`;
    await http().post('/api/v1/admin/categories').set('Authorization', s.auth).send({ nameEn: 'X', nameBn: 'এক্স', slug }).expect(403);
    await http().post('/api/v1/admin/categories').set('Authorization', admin.auth).send({ nameEn: 'X', nameBn: 'এক্স', slug: 'Bad Slug' }).expect(400);
    const cat = (await http().post('/api/v1/admin/categories').set('Authorization', admin.auth).send({ nameEn: 'X', nameBn: 'এক্স', slug }).expect(201)).body;
    await http().post('/api/v1/admin/categories').set('Authorization', admin.auth).send({ nameEn: 'X', nameBn: 'এক্স', slug }).expect(409);
    const l2 = (await http().post('/api/v1/admin/categories').set('Authorization', admin.auth).send({ nameEn: 'Y', nameBn: 'ওয়াই', slug: `${slug}-2`, parentId: cat.id }).expect(201)).body;
    const l3 = (await http().post('/api/v1/admin/categories').set('Authorization', admin.auth).send({ nameEn: 'Z', nameBn: 'জেড', slug: `${slug}-3`, parentId: l2.id }).expect(201)).body;
    await http().post('/api/v1/admin/categories').set('Authorization', admin.auth).send({ nameEn: 'W', nameBn: 'ডব্লিউ', slug: `${slug}-4`, parentId: l3.id }).expect(400);
    await http().delete(`/api/v1/admin/categories/${cat.id}`).set('Authorization', admin.auth).expect(409);
    await http().put(`/api/v1/admin/categories/${l3.id}/attributes`).set('Authorization', admin.auth).send({
      attributes: [{ key: 'storage', labelEn: 'Storage', labelBn: 'স্টোরেজ', dataType: 'TEXT', isRequired: true }],
    }).expect(200);
    const brand = { name: `${tag}Brand` };
    await http().post('/api/v1/admin/brands').set('Authorization', admin.auth).send(brand).expect(201);
    await http().post('/api/v1/admin/brands').set('Authorization', admin.auth).send(brand).expect(409);
    await http().delete(`/api/v1/admin/categories/${l3.id}`).set('Authorization', admin.auth).expect(204);
  });

  it('requires category attributes before publishing', async () => {
    const s = await seller();
    const admin = await user('ADMIN');
    const slug = `${tag}-req`;
    const cat = (await http().post('/api/v1/admin/categories').set('Authorization', admin.auth).send({ nameEn: 'R', nameBn: 'আর', slug }).expect(201)).body;
    await http().put(`/api/v1/admin/categories/${cat.id}/attributes`).set('Authorization', admin.auth).send({
      attributes: [{ key: 'storage', labelEn: 'Storage', labelBn: 'স্টোরেজ', dataType: 'TEXT', isRequired: true }],
    }).expect(200);
    const body = (attrs?: object) => ({
      newProduct: { nameEn: `${tag} Attr Item ${randomInt(1e6)}`, categoryId: cat.id, ...(attrs ? { attributes: attrs } : {}) },
      condition: 'NEW', regularPrice: 10, stock: [{ branchId: s.branchId, quantity: 1 }],
    });
    const res = await http().post('/api/v1/seller/listings').set('Authorization', s.auth).send(body()).expect(422);
    expect(JSON.stringify(res.body)).toContain('storage');
    await http().post('/api/v1/seller/listings').set('Authorization', s.auth).send(body({ storage: '128GB' })).expect(201);
  });

  // ---- Regression tests for the integration review ----

  async function extraBranch(shopId: string, lat: number, lng: number, status: 'ACTIVE' | 'DRAFT' = 'ACTIVE') {
    const branch = await prisma.shopBranch.create({
      data: { shopId, name: `Branch ${randomInt(1e6)}`, addressLine: '2 Road', district: 'Dhaka', area: 'Mirpur', latitude: lat, longitude: lng, status },
    });
    return branch.id as string;
  }

  it('flags offers for different products but not for variants of one product', async () => {
    const a = await seller();
    const b = await seller();
    const one = await catalogProduct(`${tag} Variant Phone`);
    const second = await prisma.productVariant.create({ data: { productId: one.productId, variantKey: 'storage=256gb', attributes: { storage: '256gb' } } });
    const la = (await list(a, one.variantId).expect(201)).body.listing.id;
    const lb = (await list(b, second.id).expect(201)).body.listing.id;
    const same = await http().post('/api/v1/compare').send({ listingIds: [la, lb] }).expect(200);
    expect(same.body.differentProducts).toBe(false);

    const other = await catalogProduct(`${tag} Other Phone`);
    const lc = (await list(await seller(), other.variantId).expect(201)).body.listing.id;
    const diff = await http().post('/api/v1/compare').send({ listingIds: [la, lc] }).expect(200);
    expect(diff.body.differentProducts).toBe(true);
  });

  it('honours inStock=true and inStock=false', async () => {
    const s = await seller();
    const { variantId, productId } = await catalogProduct(`${tag} Stockless Gadget`);
    await list(s, variantId, { stock: [{ branchId: s.branchId, quantity: 0 }] }).expect(201);
    const find = async (inStock: string) =>
      JSON.stringify((await http().get('/api/v1/search/products').query({ q: `${tag} stockless`, inStock }).expect(200)).body);
    expect(await find('false')).toContain(productId);
    expect(await find('true')).not.toContain(productId);
  });

  it('measures the nearest distance only from active branches that have stock', async () => {
    const s = await seller(true, 23.9, 90.4);
    const nearEmpty = await extraBranch(s.shopId, 23.8103, 90.4125);
    const nearInactive = await extraBranch(s.shopId, 23.8104, 90.4126, 'DRAFT');
    const { variantId, productId } = await catalogProduct(`${tag} Distance Item`);
    const listingId = (await list(s, variantId, { stock: [{ branchId: s.branchId, quantity: 5 }] }).expect(201)).body.listing.id;
    // Closest to the customer: one branch with no stock and one that is not active.
    await prisma.inventory.create({ data: { listingId, branchId: nearEmpty, onHand: 0 } });
    await prisma.inventory.create({ data: { listingId, branchId: nearInactive, onHand: 9 } });

    const here = { lat: 23.8103, lng: 90.4125 };
    const offers = (await http().get(`/api/v1/products/${productId}/offers`).query(here).expect(200)).body.items;
    expect(offers[0].branch.id).toBe(s.branchId);
    expect(offers[0].branch.distanceKm).toBeGreaterThan(5);
    const search = (await http().get('/api/v1/search/products').query({ q: `${tag} distance`, ...here }).expect(200)).body.items;
    expect(search[0].nearestDistanceKm).toBeGreaterThan(5);
  });

  it('shows archived listings only under the archived filter', async () => {
    const s = await seller();
    const { variantId } = await catalogProduct(`${tag} Archive Filter Item`);
    const id = (await list(s, variantId).expect(201)).body.listing.id;
    await http().delete(`/api/v1/seller/listings/${id}`).set('Authorization', s.auth).expect(204);
    const all = await http().get('/api/v1/seller/listings').set('Authorization', s.auth).expect(200);
    expect(all.body.items).toHaveLength(0);
    const archived = await http().get('/api/v1/seller/listings').query({ status: 'ARCHIVED' }).set('Authorization', s.auth).expect(200);
    expect(archived.body.items.map((i: { id: string }) => i.id)).toEqual([id]);
  });

  it('validates category attributes by type and placement, and again on reactivation', async () => {
    const s = await seller();
    const admin = await user('ADMIN');
    const cat = (await http().post('/api/v1/admin/categories').set('Authorization', admin.auth)
      .send({ nameEn: 'Phones', nameBn: 'ফোন', slug: `${tag}-phones` }).expect(201)).body;
    const definitions = (extra: object[] = []) => ({
      attributes: [
        { key: 'ram_gb', labelEn: 'RAM', labelBn: 'র‍্যাম', dataType: 'NUMBER', isRequired: true },
        { key: 'storage', labelEn: 'Storage', labelBn: 'স্টোরেজ', dataType: 'TEXT', isVariant: true },
        ...extra,
      ],
    });
    await http().put(`/api/v1/admin/categories/${cat.id}/attributes`).set('Authorization', admin.auth).send(definitions()).expect(200);
    const post = (newProduct: object) =>
      http().post('/api/v1/seller/listings').set('Authorization', s.auth).send({
        newProduct: { nameEn: `${tag} Attr ${randomInt(1e6)}`, categoryId: cat.id, ...newProduct },
        condition: 'NEW', regularPrice: 100, stock: [{ branchId: s.branchId, quantity: 1 }],
      });
    // sellers read the definitions without needing an admin account
    const defs = (await http().get(`/api/v1/categories/${cat.id}/attributes`).expect(200)).body;
    expect(defs.map((d: { key: string; isRequired: boolean }) => [d.key, d.isRequired])).toEqual([['ram_gb', true], ['storage', false]]);
    await http().get('/api/v1/categories/not-a-uuid/attributes').expect(400);
    await http().get(`/api/v1/categories/${'0'.repeat(8)}-0000-4000-8000-${'0'.repeat(12)}/attributes`).expect(404);
    // missing, wrong type, and a variant attribute placed on the product
    expect((await post({}).expect(422)).body.fields).toEqual(['ram_gb']);
    expect((await post({ attributes: { ram_gb: '8' } }).expect(422)).body.fields).toEqual(['ram_gb']);
    expect((await post({ attributes: { ram_gb: 8, storage: '128' } }).expect(422)).body.fields).toEqual(['storage']);
    const ok = await post({ attributes: { ram_gb: 8 }, variantAttributes: { storage: '128GB' } }).expect(201);
    expect(ok.body.published).toBe(false); // new products wait for approval

    // An approved product listed while valid is rejected on reactivation once the category demands more.
    await http().post(`/api/v1/admin/products/${ok.body.listing.variant.product.id}/decision`).set('Authorization', admin.auth).send({ decision: 'APPROVE' }).expect(200);
    productIds.push(ok.body.listing.variant.product.id);
    await http().post(`/api/v1/seller/listings/${ok.body.listing.id}/status`).set('Authorization', s.auth).send({ active: true }).expect(200);
    await http().post(`/api/v1/seller/listings/${ok.body.listing.id}/status`).set('Authorization', s.auth).send({ active: false }).expect(200);
    await http().put(`/api/v1/admin/categories/${cat.id}/attributes`).set('Authorization', admin.auth)
      .send(definitions([{ key: 'colour', labelEn: 'Colour', labelBn: 'রং', dataType: 'TEXT', isRequired: true }])).expect(200);
    const again = await http().post(`/api/v1/seller/listings/${ok.body.listing.id}/status`).set('Authorization', s.auth).send({ active: true });
    expect(again.status).toBe(422);
    expect(again.body.fields).toEqual(['colour']);
  });

  it('lets only one of two simultaneous product decisions win', async () => {
    const s = await seller();
    const admin = await user('ADMIN');
    const res = await http().post('/api/v1/seller/listings').set('Authorization', s.auth).send({
      newProduct: { nameEn: `${tag} Race Item`, categoryId }, condition: 'NEW', regularPrice: 10,
      stock: [{ branchId: s.branchId, quantity: 1 }],
    }).expect(201);
    const id = res.body.listing.variant.product.id;
    productIds.push(id);
    const decide = (decision: string) =>
      http().post(`/api/v1/admin/products/${id}/decision`).set('Authorization', admin.auth).send({ decision, reason: 'race' });
    const results = await Promise.all([decide('APPROVE'), decide('REJECT'), decide('APPROVE'), decide('REJECT')]);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(3);
    expect(await prisma.auditLog.count({ where: { entityId: id, action: { in: ['PRODUCT_ACTIVE', 'PRODUCT_REJECTED'] } } })).toBe(1);
  });

  it('keeps stock history append-only and protects inventory that has history', async () => {
    const s = await seller();
    const { variantId } = await catalogProduct(`${tag} History Item`);
    const listingId = (await list(s, variantId).expect(201)).body.listing.id;
    const inventory = await prisma.inventory.findFirst({ where: { listingId } });
    const movement = await prisma.stockMovement.findFirst({ where: { inventoryId: inventory.id } });
    expect(movement.type).toBe('OPENING');

    await expect(prisma.stockMovement.update({ where: { id: movement.id }, data: { reason: 'edited' } })).rejects.toThrow();
    await expect(prisma.stockMovement.delete({ where: { id: movement.id } })).rejects.toThrow();
    await expect(prisma.$executeRaw`DELETE FROM "StockMovement" WHERE "id" = ${movement.id}::uuid`).rejects.toThrow();
    // Deleting the inventory, its listing or the shop must not silently erase history.
    await expect(prisma.inventory.delete({ where: { id: inventory.id } })).rejects.toThrow();
    await expect(prisma.listing.delete({ where: { id: listingId } })).rejects.toThrow();
    expect(await prisma.stockMovement.count({ where: { inventoryId: inventory.id } })).toBe(1);
  });
});
