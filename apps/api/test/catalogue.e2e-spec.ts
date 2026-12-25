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
    if (prisma && shopIds.length > 0) {
      await prisma.$executeRaw`UPDATE "Listing" SET "status"='ARCHIVED' WHERE "shopId" = ANY(${shopIds}::uuid[])`;
    }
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
    if (role === 'ADMIN') {
      await prisma.adminMfa.create({
        data: { userId: created.id, secretCiphertext: 'test-only-encrypted-secret', enabledAt: new Date() },
      });
      await prisma.userSession.updateMany({
        where: { userId: created.id, revokedAt: null },
        data: { adminMfaVerifiedAt: new Date() },
      });
    }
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

  it('records price history when a scheduled sale window changes', async () => {
    const s = await seller();
    const { variantId } = await catalogProduct(`${tag} Scheduled Sale Item`);
    const saleStarts = new Date(Date.now() + 60 * 60 * 1000);
    const saleEnds = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const created = await list(s, variantId, {
      regularPrice: 1000,
      salePrice: 900,
      saleStarts: saleStarts.toISOString(),
      saleEnds: saleEnds.toISOString(),
    }).expect(201);
    const listingId = created.body.listing.id;
    expect(created.body.listing.effectivePrice).toBe(1000);

    await http()
      .patch(`/api/v1/seller/listings/${listingId}`)
      .set('Authorization', s.auth)
      .send({ saleStarts: new Date(Date.now() - 60 * 1000).toISOString() })
      .expect(200);

    const history = await prisma.priceHistory.findMany({
      where: { listingId },
      orderBy: { createdAt: 'asc' },
    });
    expect(history).toHaveLength(2);
    expect(Number(history[1].price)).toBe(900);
  });

  it('rejects inventory assigned to a branch owned by another shop', async () => {
    const owner = await seller();
    const other = await seller();
    const { variantId } = await catalogProduct(`${tag} Branch Ownership Item`);
    const listing = (await list(owner, variantId).expect(201)).body.listing;

    await expect(prisma.inventory.create({
      data: {
        listingId: listing.id,
        branchId: other.branchId,
        onHand: 1,
      },
    })).rejects.toThrow();
  });

  it('keeps stock movements append-only and restricts inventory deletion', async () => {
    const s = await seller();
    const { variantId } = await catalogProduct(`${tag} Immutable Stock Item`);
    const listing = (await list(s, variantId).expect(201)).body.listing;
    const movement = await prisma.stockMovement.findFirst({
      where: { inventory: { listingId: listing.id } },
    });
    const inventory = await prisma.inventory.findFirst({
      where: { listingId: listing.id },
    });

    await expect(
      prisma.stockMovement.update({
        where: { id: movement.id },
        data: { onHandDelta: 999 },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.stockMovement.delete({ where: { id: movement.id } }),
    ).rejects.toThrow();
    await expect(
      prisma.inventory.delete({ where: { id: inventory.id } }),
    ).rejects.toThrow();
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
    const out = await seller(true, 23.81031, 90.4125);
    await list(out, variantId, { regularPrice: 100, stock: [{ branchId: out.branchId, quantity: 0 }] }).expect(201);

    await http()
      .get(`/api/v1/products/${productId}/offers`)
      .query({ sort: 'distance' })
      .expect(400);

    const offers = (await http().get(`/api/v1/products/${productId}/offers`).query({ lat: 23.8103, lng: 90.4125 }).expect(200)).body;
    const rows: any[] = offers.items;
    const cheapest = rows.find((r) => r.labels?.includes('CHEAPEST'));
    expect(cheapest.price ?? cheapest.effectivePrice).toBe(900);
    const outOfStock = rows.find((r) => r.inStock === false);
    expect(outOfStock.branch).toBeNull();

    const priced = await http().get('/api/v1/search/products').query({ q: `${tag} compare`, minPrice: 950 }).expect(200);
    expect(JSON.stringify(priced.body)).toContain(productId);
    const none = await http().get('/api/v1/search/products').query({ q: `${tag} compare`, minPrice: 5000 }).expect(200);
    expect(JSON.stringify(none.body)).not.toContain(productId);

    const outOnly = await catalogProduct(`${tag} Compare Out Only`);
    await list(out, outOnly.variantId, {
      regularPrice: 250,
      stock: [{ branchId: out.branchId, quantity: 0 }],
    }).expect(201);
    const inStockResults = await http().get('/api/v1/search/products')
      .query({ q: `${tag} compare`, inStock: true }).expect(200);
    expect(inStockResults.body.items.some((item: any) => item.productId === productId)).toBe(true);
    const outOfStockResults = await http().get('/api/v1/search/products')
      .query({ q: `${tag} compare`, inStock: false }).expect(200);
    const outOfStockIds = outOfStockResults.body.items.map((item: any) => item.productId);
    expect(outOfStockIds).toContain(outOnly.productId);
    expect(outOfStockIds).not.toContain(productId);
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
    const concurrentDecisions = await Promise.all([
      http().post(`/api/v1/admin/products/${productId}/decision`).set('Authorization', admin.auth).send({ decision: 'APPROVE' }),
      http().post(`/api/v1/admin/products/${productId}/decision`).set('Authorization', admin.auth).send({ decision: 'APPROVE' }),
    ]);
    expect(concurrentDecisions.map((response) => response.status).sort((a, b) => a - b)).toEqual([200, 409]);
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
      attributes: [
        { key: 'storage', labelEn: 'Storage', labelBn: 'স্টোরেজ', dataType: 'TEXT', isRequired: true },
        { key: 'storage', labelEn: 'Duplicate', labelBn: 'ডুপ্লিকেট', dataType: 'TEXT' },
      ],
    }).expect(400);
    await http().put(`/api/v1/admin/categories/${l3.id}/attributes`).set('Authorization', admin.auth).send({
      attributes: [{ key: 'storage', labelEn: 'Storage', labelBn: 'স্টোরেজ', dataType: 'TEXT', isRequired: true }],
    }).expect(200);
    await http().put(`/api/v1/admin/categories/${l3.id}/attributes`).set('Authorization', admin.auth).send({
      attributes: [{ key: 'ram', labelEn: 'RAM', labelBn: 'র‍্যাম', dataType: 'NUMBER', isRequired: false, isVariant: true }],
    }).expect(200);
    const attributeAudit = await prisma.auditLog.findFirst({
      where: { entityId: l3.id, action: 'CATEGORY_ATTRIBUTES_SET' },
      orderBy: { createdAt: 'desc' },
    });
    expect(attributeAudit.before).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'storage' }),
    ]));
    expect(attributeAudit.after).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'ram', isVariant: true }),
    ]));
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
    const categoryResponse = await http().get('/api/v1/categories?lang=en').expect(200);
    const categoryTree = categoryResponse.body.data ?? categoryResponse.body;
    const findCategory = (nodes: any[]): any => {
      for (const node of nodes) {
        if (node.id === cat.id) return node;
        const nested = findCategory(node.children ?? []);
        if (nested) return nested;
      }
      return undefined;
    };
    expect(findCategory(categoryTree)?.attributes).toContainEqual(expect.objectContaining({
      key: 'storage', dataType: 'TEXT', isRequired: true, isVariant: false,
    }));

    const body = (attrs?: object) => ({
      newProduct: { nameEn: `${tag} Attr Item ${randomInt(1e6)}`, categoryId: cat.id, ...(attrs ? { attributes: attrs } : {}) },
      condition: 'NEW', regularPrice: 10, stock: [{ branchId: s.branchId, quantity: 1 }],
    });
    const res = await http().post('/api/v1/seller/listings').set('Authorization', s.auth).send(body()).expect(422);
    expect(JSON.stringify(res.body)).toContain('storage');
    await http().post('/api/v1/seller/listings').set('Authorization', s.auth).send(body({ storage: '128GB', unknown_attribute: 'not-defined' })).expect(422);
    await http().post('/api/v1/seller/listings').set('Authorization', s.auth).send(body({ storage: '128GB' })).expect(201);

    await http().put(`/api/v1/admin/categories/${cat.id}/attributes`)
      .set('Authorization', admin.auth)
      .send({ attributes: [] })
      .expect(409);
  });
  it('hides restricted categories and prevents sellers from bypassing the restriction', async () => {
    const s = await seller();
    const admin = await user('ADMIN');
    const slug = `${tag}-restricted`;
    const parent = (await http().post('/api/v1/admin/categories')
      .set('Authorization', admin.auth)
      .send({ nameEn: 'Restricted parent', nameBn: 'সীমাবদ্ধ', slug })
      .expect(201)).body;
    const child = (await http().post('/api/v1/admin/categories')
      .set('Authorization', admin.auth)
      .send({ nameEn: 'Restricted child', nameBn: 'সীমাবদ্ধ শিশু', slug: `${slug}-child`, parentId: parent.id })
      .expect(201)).body;

    await http().patch(`/api/v1/admin/categories/${parent.id}`)
      .set('Authorization', admin.auth)
      .send({ isRestricted: true })
      .expect(409);

    const product = await prisma.product.create({
      data: {
        categoryId: child.id,
        nameEn: `${tag} Restricted Item`,
        status: 'ACTIVE',
        variants: { create: { variantKey: 'default', attributes: {} } },
      },
      include: { variants: true },
    });
    const listing = await http().post('/api/v1/seller/listings')
      .set('Authorization', s.auth)
      .send({
        variantId: product.variants[0].id,
        condition: 'NEW',
        regularPrice: 100,
        stock: [{ branchId: s.branchId, quantity: 2 }],
      })
      .expect(201);
    expect(listing.body.published).toBe(true);

    await http().patch(`/api/v1/admin/categories/${child.id}`)
      .set('Authorization', admin.auth)
      .send({ isRestricted: true })
      .expect(200);

    await http().get(`/api/v1/products/${product.id}`).expect(404);
    await http().get(`/api/v1/products/${product.id}/offers`).expect(404);
    const categoryResponse = await http().get('/api/v1/categories?lang=en').expect(200);
    const categoryTree = categoryResponse.body.data ?? categoryResponse.body;
    const collectIds = (nodes: any[]): string[] =>
      nodes.flatMap((node) => [node.id, ...collectIds(node.children ?? [])]);
    expect(collectIds(categoryTree)).not.toContain(child.id);
    const search = await http().get('/api/v1/search/products')
      .query({ q: 'Restricted Item' })
      .expect(200);
    expect(JSON.stringify(search.body)).not.toContain(product.id);
    await http().post('/api/v1/seller/listings')
      .set('Authorization', s.auth)
      .send({
        variantId: product.variants[0].id,
        condition: 'NEW',
        regularPrice: 100,
        stock: [{ branchId: s.branchId, quantity: 2 }],
      })
      .expect(404);
    await http().post(`/api/v1/seller/listings/${listing.body.listing.id}/status`)
      .set('Authorization', s.auth)
      .send({ active: true })
      .expect(409);
    await http().post('/api/v1/admin/categories')
      .set('Authorization', admin.auth)
      .send({ nameEn: 'Nested restricted', nameBn: 'সীমাবদ্ধ', slug: `${slug}-nested`, parentId: child.id })
      .expect(400);
  });

  it('serializes child-category creation against parent restriction', async () => {
    const admin = await user('ADMIN');
    const slug = `${tag}-category-race`;
    const parent = (await http().post('/api/v1/admin/categories')
      .set('Authorization', admin.auth)
      .send({ nameEn: 'Race parent', nameBn: 'রেস প্যারেন্ট', slug })
      .expect(201)).body;

    const [childResponse, restrictionResponse] = await Promise.all([
      http().post('/api/v1/admin/categories')
        .set('Authorization', admin.auth)
        .send({ nameEn: 'Race child', nameBn: 'রেস চাইল্ড', slug: `${slug}-child`, parentId: parent.id }),
      http().patch(`/api/v1/admin/categories/${parent.id}`)
        .set('Authorization', admin.auth)
        .send({ isRestricted: true }),
    ]);

    expect(Number(childResponse.status === 201) + Number(restrictionResponse.status === 200)).toBe(1);
    const [savedParent, children] = await Promise.all([
      prisma.category.findUnique({ where: { id: parent.id } }),
      prisma.category.findMany({ where: { parentId: parent.id } }),
    ]);
    expect(Boolean(savedParent?.isRestricted) && children.length > 0).toBe(false);
  });

  it('does not publish listings from an inactive shop', async () => {
    const s = await seller();
    const { variantId } = await catalogProduct(`${tag} Inactive Shop Item`);
    await prisma.shop.update({ where: { id: s.shopId }, data: { status: 'DRAFT' } });

    const response = await list(s, variantId).expect(201);
    expect(response.body.published).toBe(false);
    expect(response.body.notPublishedReason).toBe('SHOP_NOT_ACTIVE');
  });

  it('flags offers for different products but not for variants of one product', async () => {
    const a = await seller();
    const b = await seller();
    const one = await catalogProduct(`${tag} Variant Phone`);
    const second = await prisma.productVariant.create({ data: { productId: one.productId, variantKey: 'second', attributes: {} } });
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
  it('publishes nearby active shops and their public profile with Dhaka opening status', async () => {
    const s = await seller(true, 23.87, 90.4);
    const openingHours = Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek, isClosed: false, opensAt: '00:00', closesAt: '23:59',
    }));
    await http().patch(`/api/v1/seller/business/branches/${s.branchId}/schedule`)
      .set('Authorization', s.auth)
      .send({ openingHours, deliveryAvailable: true })
      .expect(200);

    const nearby = await http().get('/api/v1/shops/nearby?lat=23.87&lng=90.4&radiusKm=5').expect(200);
    expect(nearby.body.items.some((item: any) => item.shopId === s.shopId)).toBe(true);
    const shop = await prisma.shop.findUnique({ where: { id: s.shopId }, select: { slug: true } });
    const profile = await http().get(`/api/v1/shops/${shop.slug}`).expect(200);
    expect(profile.body.id).toBe(s.shopId);
    expect(profile.body.branches[0].deliveryAvailable).toBe(true);
    expect(profile.body.branches[0].openingHours).toHaveLength(7);
  });

  it('does not return shops outside the requested nearby radius', async () => {
    const s = await seller(true, 23.87, 90.4);
    const nearby = await http().get('/api/v1/shops/nearby?lat=23.80&lng=90.4&radiusKm=1').expect(200);
    expect(nearby.body.items.some((item: any) => item.shopId === s.shopId)).toBe(false);
  });

  it('ranks in-stock offers by price plus ৳10/km and enforces price and distance limits', async () => {
    const near = await seller(true, 23.87, 90.4);
    const far = await seller(true, 23.90, 90.4);
    const { variantId, productId } = await catalogProduct(`${tag} Weighted Ranking Item`);
    const nearListing = (await list(near, variantId, { regularPrice: 920 }).expect(201)).body.listing.id;
    const farListing = (await list(far, variantId, { regularPrice: 900 }).expect(201)).body.listing.id;

    const balanced = await http().get(`/api/v1/products/${productId}/offers`)
      .query({ lat: 23.87, lng: 90.4, sort: 'balanced' }).expect(200);
    expect(balanced.body.items[0].listingId).toBe(nearListing);
    expect(balanced.body.items[0].rankingScore).toBe(920);

    const priceLimited = await http().get(`/api/v1/products/${productId}/offers`)
      .query({ lat: 23.87, lng: 90.4, maxPrice: 910 }).expect(200);
    expect(priceLimited.body.items.map((item: any) => item.listingId)).toEqual([farListing]);

    const distanceLimited = await http().get(`/api/v1/products/${productId}/offers`)
      .query({ lat: 23.87, lng: 90.4, maxDistanceKm: 1 }).expect(200);
    expect(distanceLimited.body.items.map((item: any) => item.listingId)).toEqual([nearListing]);
  });

  it('returns preorder options when no matching in-stock offer exists nearby', async () => {
    const s = await seller(true, 23.87, 90.4);
    const { variantId, productId } = await catalogProduct(`${tag} Preorder Fallback Item`);
    await list(s, variantId, { stock: [{ branchId: s.branchId, quantity: 0 }], isPreorder: true }).expect(201);
    const response = await http().get(`/api/v1/products/${productId}/offers`)
      .query({ lat: 23.87, lng: 90.4 }).expect(200);
    expect(response.body.availability).toBe('NO_NEARBY_STOCK');
    expect(response.body.preorderAvailable).toBe(true);
    expect(response.body.items).toHaveLength(1);
  });


  it('creates one inventory row and opening movement for every selected owned branch', async () => {
    const owner = await seller();
    const other = await seller();
    const { variantId } = await catalogProduct(`${tag} Multi Branch Opening Stock`);

    const secondBranch = await prisma.shopBranch.create({
      data: {
        shopId: owner.shopId,
        name: 'Second test branch',
        addressLine: '2 Test Road',
        district: 'Dhaka',
        area: 'Mirpur',
        latitude: 23.805,
        longitude: 90.367,
        status: 'ACTIVE',
      },
    });

    const beforeListings = await prisma.listing.count({ where: { shopId: owner.shopId } });
    const beforeForeignMovements = await prisma.stockMovement.count({
      where: { inventory: { branchId: other.branchId } },
    });

    // A foreign branch ID is rejected before the listing or stock ledger is written.
    await list(owner, variantId, {
      stock: [{ branchId: owner.branchId, quantity: 2 }, { branchId: other.branchId, quantity: 3 }],
    }).expect(400);
    expect(await prisma.listing.count({ where: { shopId: owner.shopId } })).toBe(beforeListings);
    expect(await prisma.stockMovement.count({
      where: { inventory: { branchId: other.branchId } },
    })).toBe(beforeForeignMovements);

    const response = await list(owner, variantId, {
      stock: [
        { branchId: owner.branchId, quantity: 2 },
        { branchId: secondBranch.id, quantity: 3 },
      ],
    }).expect(201);

    expect(response.body.published).toBe(true);
    const listingId = response.body.listing.id;
    const inventories = await prisma.inventory.findMany({
      where: { listingId },
      orderBy: { branchId: 'asc' },
      select: { id: true, branchId: true, onHand: true, reserved: true },
    });
    expect(inventories).toHaveLength(2);
    expect(inventories.map((row: any) => ({
      branchId: row.branchId,
      onHand: Number(row.onHand),
      reserved: Number(row.reserved),
    }))).toEqual(expect.arrayContaining([
      { branchId: owner.branchId, onHand: 2, reserved: 0 },
      { branchId: secondBranch.id, onHand: 3, reserved: 0 },
    ]));

    const movements = await prisma.stockMovement.findMany({
      where: { inventoryId: { in: inventories.map((row: any) => row.id) }, type: 'OPENING' },
      orderBy: { inventoryId: 'asc' },
      select: { inventoryId: true, onHandDelta: true, onHandAfter: true, actorId: true },
    });
    expect(movements).toHaveLength(2);
    for (const inventory of inventories) {
      const movement = movements.find((row: any) => row.inventoryId === inventory.id);
      expect(movement).toBeDefined();
      expect(Number(movement.onHandDelta)).toBe(Number(inventory.onHand));
      expect(Number(movement.onHandAfter)).toBe(Number(inventory.onHand));
      expect(movement.actorId).toBe(owner.id);
    }
  });

});
