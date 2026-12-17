import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt, randomUUID } from 'node:crypto';
import request from 'supertest';

const testDatabase = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabase)('Seller inventory and stock history (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  let categoryId: string;
  const password = 'Test-Password-123';

  beforeAll(async () => {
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
    await app?.close();
  });

  const http = () => request(app.getHttpServer());

  async function seller() {
    const n = randomInt(10_000_000, 99_999_999);
    const email = `inventory-${n}-${Date.now()}@example.test`;
    const user = await prisma.user.create({
      data: {
        name: 'Inventory Seller',
        email,
        phone: `+88019${n}`,
        passwordHash: await hash(password),
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
        roles: { create: { role: 'CUSTOMER' } },
      },
    });
    const login = await http().post('/api/v1/auth/login').send({ identifier: email, password }).expect(200);
    const auth = `Bearer ${login.body.accessToken}`;
    await http().post('/api/v1/seller/business').set('Authorization', auth).send({
      ownerName: 'Inventory Seller',
      businessName: `Inventory Shop ${n}`,
      businessEmail: email,
      businessPhone: `019${n}`,
      addressLine: '1 Test Road',
      district: 'Dhaka',
      area: 'Mirpur',
      latitude: 23.8041,
      longitude: 90.3667,
      categoryId,
      acceptAgreement: true,
    }).expect(201);
    const shop = await prisma.shop.findFirst({ where: { sellerId: user.id }, include: { branches: true } });
    return { id: user.id, auth, shopId: shop.id, branchId: shop.branches[0].id };
  }

  async function listing(s: { auth: string; branchId: string }) {
    const product = await prisma.product.create({
      data: {
        categoryId,
        nameEn: `Inventory Test ${randomUUID().slice(0, 8)}`,
        status: 'ACTIVE',
        variants: { create: { variantKey: 'default', attributes: {} } },
      },
      include: { variants: true },
    });
    const response = await http().post('/api/v1/seller/listings').set('Authorization', s.auth).send({
      variantId: product.variants[0].id,
      condition: 'NEW',
      regularPrice: 100,
      stock: [{ branchId: s.branchId, quantity: 5 }],
    }).expect(201);
    return response.body.listing;
  }

  it('adjusts stock, writes off losses, supports safe retries and exposes immutable history', async () => {
    const s = await seller();
    const item = await listing(s);
    const operationId = randomUUID();

    const purchase = await http().post('/api/v1/seller/inventory/adjust')
      .set('Authorization', s.auth)
      .send({
        listingId: item.id,
        branchId: s.branchId,
        movement: 'PURCHASE',
        quantityDelta: 3,
        reason: 'Supplier purchase',
        operationId,
      })
      .expect(201);
    expect(purchase.body.inventory).toMatchObject({ onHand: 8, reserved: 0, available: 8 });
    expect(purchase.body.replayed).toBe(false);

    const replay = await http().post('/api/v1/seller/inventory/adjust')
      .set('Authorization', s.auth)
      .send({
        listingId: item.id,
        branchId: s.branchId,
        movement: 'PURCHASE',
        quantityDelta: 3,
        reason: 'Supplier purchase',
        operationId,
      })
      .expect(201);
    expect(replay.body.replayed).toBe(true);
    expect(replay.body.inventory.onHand).toBe(8);
    expect(replay.body.movementId).toBe(purchase.body.movementId);

    const writeOff = await http().post('/api/v1/seller/inventory/write-off')
      .set('Authorization', s.auth)
      .send({
        listingId: item.id,
        branchId: s.branchId,
        quantity: 2,
        reason: 'Damaged during storage',
        operationId: randomUUID(),
      })
      .expect(201);
    expect(writeOff.body.inventory).toMatchObject({ onHand: 6, reserved: 0, available: 6 });

    const inventoryId = writeOff.body.inventory.id;
    const history = await http().get(`/api/v1/seller/inventory/${inventoryId}/movements`)
      .set('Authorization', s.auth)
      .expect(200);
    expect(history.body.total).toBe(3);
    expect(history.body.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'OPENING', onHandBefore: 0, onHandAfter: 5 }),
      expect.objectContaining({ type: 'ADJUSTMENT', onHandBefore: 5, onHandAfter: 8, actorId: s.id }),
      expect.objectContaining({ type: 'WRITE_OFF', onHandBefore: 8, onHandAfter: 6, reason: 'Damaged during storage' }),
    ]));

    const exported = await http().get(`/api/v1/seller/inventory/${inventoryId}/movements/export?type=WRITE_OFF`)
      .set('Authorization', s.auth)
      .expect(200);
    expect(exported.body.count).toBe(1);
    expect(exported.body.csv).toContain('movement_type');
    expect(exported.body.csv).toContain('Damaged during storage');
    expect(exported.body.csv).toContain('8');
    expect(exported.body.csv).toContain('-2');
    expect(exported.body.csv).toContain('6');

    const inventoryList = await http().get('/api/v1/seller/inventory')
      .set('Authorization', s.auth)
      .expect(200);
    expect(inventoryList.body.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: inventoryId, onHand: 6, available: 6, stockStatus: 'AVAILABLE' }),
    ]));

    const belowThreshold = await http().post('/api/v1/seller/inventory/adjust')
      .set('Authorization', s.auth)
      .send({ listingId: item.id, branchId: s.branchId, movement: 'COUNT_CORRECTION', quantityDelta: -1, reason: 'Threshold crossing', operationId: randomUUID() })
      .expect(201);
    expect(belowThreshold.body.alertTriggered).toBe(true);
    expect(belowThreshold.body.inventory.lowStockAlertActive).toBe(true);

    const restock = await http().post('/api/v1/seller/inventory/adjust')
      .set('Authorization', s.auth)
      .send({ listingId: item.id, branchId: s.branchId, movement: 'PURCHASE', quantityDelta: 2, reason: 'Restock above threshold', operationId: randomUUID() })
      .expect(201);
    expect(restock.body.inventory.lowStockAlertActive).toBe(false);

    const threshold = await http().patch(`/api/v1/seller/inventory/${inventoryId}/threshold`)
      .set('Authorization', s.auth).send({ threshold: 10 }).expect(200);
    expect(threshold.body).toMatchObject({ lowStockThreshold: 10, lowStockAlertActive: true });
  });

  it('rejects write-offs beyond available stock and adjustments below reservations', async () => {
    const s = await seller();
    const item = await listing(s);
    const inventory = await prisma.inventory.findFirst({ where: { listingId: item.id } });
    await prisma.inventory.update({ where: { id: inventory.id }, data: { reserved: 4 } });

    await http().post('/api/v1/seller/inventory/write-off')
      .set('Authorization', s.auth)
      .send({
        listingId: item.id,
        branchId: s.branchId,
        quantity: 2,
        reason: 'Damaged stock',
        operationId: randomUUID(),
      })
      .expect(409);

    await http().post('/api/v1/seller/inventory/adjust')
      .set('Authorization', s.auth)
      .send({
        listingId: item.id,
        branchId: s.branchId,
        movement: 'COUNT_CORRECTION',
        quantityDelta: -2,
        reason: 'Physical count correction',
        operationId: randomUUID(),
      })
      .expect(409);

    const unchanged = await prisma.inventory.findUnique({ where: { id: inventory.id } });
    expect(Number(unchanged.onHand)).toBe(5);
    expect(Number(unchanged.reserved)).toBe(4);
  });

  it('does not disclose another seller inventory and validates stock inputs', async () => {
    const owner = await seller();
    const other = await seller();
    const item = await listing(owner);

    await http().post('/api/v1/seller/inventory/adjust')
      .set('Authorization', other.auth)
      .send({
        listingId: item.id,
        branchId: owner.branchId,
        movement: 'PURCHASE',
        quantityDelta: 1,
        reason: 'Foreign listing',
        operationId: randomUUID(),
      })
      .expect(404);

    await http().post('/api/v1/seller/inventory/write-off')
      .set('Authorization', owner.auth)
      .send({
        listingId: item.id,
        branchId: owner.branchId,
        quantity: 0,
        reason: 'Invalid quantity',
        operationId: randomUUID(),
      })
      .expect(400);
  });
});
