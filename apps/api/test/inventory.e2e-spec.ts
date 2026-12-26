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


  async function customer() {
    const n = randomInt(10_000_000, 99_999_999);
    const email = `customer-${n}-${Date.now()}@example.test`;
    const user = await prisma.user.create({
      data: {
        name: 'Inventory Customer',
        email,
        phone: `+88018${n}`,
        passwordHash: await hash(password),
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
        roles: { create: { role: 'CUSTOMER' } },
      },
    });
    const login = await http().post('/api/v1/auth/login').send({ identifier: email, password }).expect(200);
    return { id: user.id, auth: `Bearer ${login.body.accessToken}` };
  }

  async function activateSeller(s: { id: string; shopId: string; branchId: string }) {
    await prisma.sellerProfile.update({ where: { userId: s.id }, data: { status: 'APPROVED' } });
    await prisma.shop.update({ where: { id: s.shopId }, data: { status: 'ACTIVE' } });
    await prisma.shopBranch.update({ where: { id: s.branchId }, data: { status: 'ACTIVE' } });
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

  it('serializes 100 concurrent reservations for 10 available units without overselling', async () => {
    const s = await seller();
    await activateSeller(s);
    const item = await listing(s);
    await http().post('/api/v1/seller/inventory/adjust').set('Authorization', s.auth).send({
      listingId: item.id, branchId: s.branchId, movement: 'PURCHASE',
      quantityDelta: 5, reason: 'Concurrency test stock', operationId: randomUUID(),
    }).expect(201);
    const inventory = await prisma.inventory.findFirst({ where: { listingId: item.id } });
    const c = await customer();

    const responses = await Promise.all(Array.from({ length: 100 }, () =>
      http().post('/api/v1/inventory/reservations').set('Authorization', c.auth).send({
        inventoryId: inventory.id, quantity: 1, reference: randomUUID(),
      }),
    ));
    expect(responses.filter((response) => response.status === 201)).toHaveLength(10);
    expect(responses.filter((response) => response.status === 409)).toHaveLength(90);
    const finalInventory = await prisma.inventory.findUnique({ where: { id: inventory.id } });
    expect(Number(finalInventory.onHand)).toBe(10);
    expect(Number(finalInventory.reserved)).toBe(10);
    expect(Number(finalInventory.onHand) - Number(finalInventory.reserved)).toBe(0);
  });

  it('replays idempotently, releases once, and fulfils reserved stock exactly once', async () => {
    const s = await seller();
    await activateSeller(s);
    const item = await listing(s);
    const inventory = await prisma.inventory.findFirst({ where: { listingId: item.id } });
    const c = await customer();
    const reference = randomUUID();
    const payload = { inventoryId: inventory.id, quantity: 2, reference };

    const first = await http().post('/api/v1/inventory/reservations').set('Authorization', c.auth).send(payload).expect(201);
    const replay = await http().post('/api/v1/inventory/reservations').set('Authorization', c.auth).send(payload).expect(201);
    expect(first.body.reservation.id).toBe(replay.body.reservation.id);
    expect(replay.body.replayed).toBe(true);
    await http().post('/api/v1/inventory/reservations').set('Authorization', c.auth)
      .send({ ...payload, quantity: 3 }).expect(409);
    let current = await prisma.inventory.findUnique({ where: { id: inventory.id } });
    expect(Number(current.reserved)).toBe(2);

    await http().post(`/api/v1/seller/inventory/reservations/${first.body.reservation.id}/fulfill`)
      .set('Authorization', s.auth).expect(201);
    await http().post(`/api/v1/seller/inventory/reservations/${first.body.reservation.id}/fulfill`)
      .set('Authorization', s.auth).expect(201);
    current = await prisma.inventory.findUnique({ where: { id: inventory.id } });
    expect(Number(current.onHand)).toBe(3);
    expect(Number(current.reserved)).toBe(0);

    const movements = await prisma.stockMovement.findMany({
      where: { inventoryId: inventory.id }, orderBy: { createdAt: 'asc' },
    });
    expect(movements.map((movement: { type: string }) => movement.type)).toEqual(
      expect.arrayContaining(['RESERVE', 'SALE']),
    );
  });

  it('prevents cross-customer release and cross-seller fulfilment, and expires reservations once', async () => {
    const owner = await seller();
    const otherSeller = await seller();
    await activateSeller(owner);
    await activateSeller(otherSeller);
    const item = await listing(owner);
    const inventory = await prisma.inventory.findFirst({ where: { listingId: item.id } });
    const c = await customer();
    const otherCustomer = await customer();

    const created = await http().post('/api/v1/inventory/reservations').set('Authorization', c.auth).send({
      inventoryId: inventory.id, quantity: 1, reference: randomUUID(),
    }).expect(201);
    const reservationId = created.body.reservation.id;
    const reservationBefore = await prisma.inventoryReservation.findUnique({ where: { id: reservationId } });
    const inventoryBefore = await prisma.inventory.findUnique({ where: { id: inventory.id } });
    const movementsBefore = await prisma.stockMovement.count({ where: { inventoryId: inventory.id } });

    await http().delete(`/api/v1/inventory/reservations/${reservationId}`)
      .set('Authorization', otherCustomer.auth).expect(404);
    await http().post(`/api/v1/seller/inventory/reservations/${reservationId}/fulfill`)
      .set('Authorization', otherSeller.auth).expect(404);

    const [reservationAfterAttack, inventoryAfterAttack, movementsAfterAttack] = await Promise.all([
      prisma.inventoryReservation.findUnique({ where: { id: reservationId } }),
      prisma.inventory.findUnique({ where: { id: inventory.id } }),
      prisma.stockMovement.count({ where: { inventoryId: inventory.id } }),
    ]);
    expect(reservationAfterAttack).toEqual(reservationBefore);
    expect(inventoryAfterAttack).toMatchObject({
      onHand: inventoryBefore.onHand,
      reserved: inventoryBefore.reserved,
    });
    expect(movementsAfterAttack).toBe(movementsBefore);

    const cancelRef = randomUUID();
    const cancelCreated = await http().post('/api/v1/inventory/reservations').set('Authorization', c.auth).send({
      inventoryId: inventory.id, quantity: 1, reference: cancelRef,
    }).expect(201);
    await http().delete(`/api/v1/inventory/reservations/${cancelCreated.body.reservation.id}`)
      .set('Authorization', c.auth).expect(200);
    await http().delete(`/api/v1/inventory/reservations/${cancelCreated.body.reservation.id}`)
      .set('Authorization', c.auth).expect(200);

    await prisma.inventoryReservation.update({
      where: { id: reservationId }, data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const service = app.get((await import('../src/seller/reservation.service.js')).InventoryReservationService);
    expect((await service.expireDueReservations()).expiredCount).toBe(1);
    expect((await service.expireDueReservations()).expiredCount).toBe(0);
    const finalInventory = await prisma.inventory.findUnique({ where: { id: inventory.id } });
    expect(Number(finalInventory.reserved)).toBe(0);
    const expired = await prisma.inventoryReservation.findUnique({ where: { id: reservationId } });
    expect(expired.status).toBe('EXPIRED');
  });

  it('records an offline sale, snapshots price and immediately reduces public available stock', async () => {
    const s = await seller();
    await activateSeller(s);
    const item = await listing(s);
    await http().post('/api/v1/seller/inventory/adjust').set('Authorization', s.auth).send({
      listingId: item.id, branchId: s.branchId, movement: 'PURCHASE',
      quantityDelta: 15, reason: 'Opening shop stock', operationId: randomUUID(),
    }).expect(201);
    const inventory = await prisma.inventory.findFirst({ where: { listingId: item.id } });
    const reference = randomUUID();
    const payload = {
      branchId: s.branchId,
      reference,
      items: [{ inventoryId: inventory.id, quantity: 2, unitPrice: 150 }],
    };

    const recorded = await http().post('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', s.auth).send(payload).expect(201);
    expect(Number(recorded.body.sale.totalAmount)).toBe(300);
    expect(recorded.body.sale.lines).toHaveLength(1);
    expect(Number(recorded.body.sale.lines[0].unitPrice)).toBe(150);
    expect(recorded.body.replayed).toBe(false);

    const replay = await http().post('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', s.auth).send(payload).expect(201);
    expect(replay.body.replayed).toBe(true);
    expect(replay.body.sale.id).toBe(recorded.body.sale.id);

    const current = await prisma.inventory.findUnique({ where: { id: inventory.id } });
    expect(Number(current.onHand)).toBe(18);
    expect(Number(current.reserved)).toBe(0);
    expect(Number(current.onHand) - Number(current.reserved)).toBe(18);

    const movement = await prisma.stockMovement.findFirst({
      where: { inventoryId: inventory.id, type: 'SALE_OFFLINE' },
    });
    expect(movement).toMatchObject({ source: 'OFFLINE', actorId: s.id });
    expect(Number(movement.onHandDelta)).toBe(-2);

    const history = await http().get(`/api/v1/seller/inventory/${inventory.id}/movements?type=SALE_OFFLINE`)
      .set('Authorization', s.auth).expect(200);
    expect(history.body.total).toBe(1);
  });


  it('voids an offline sale once, restores stock and keeps the sale visible as VOIDED', async () => {
    const s = await seller();
    await activateSeller(s);
    const item = await listing(s);
    await http().post('/api/v1/seller/inventory/adjust').set('Authorization', s.auth).send({
      listingId: item.id, branchId: s.branchId, movement: 'PURCHASE',
      quantityDelta: 10, reason: 'Opening stock', operationId: randomUUID(),
    }).expect(201);
    const inventory = await prisma.inventory.findFirst({ where: { listingId: item.id } });
    const created = await http().post('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', s.auth)
      .send({ branchId: s.branchId, reference: randomUUID(), items: [{ inventoryId: inventory.id, quantity: 3 }] })
      .expect(201);

    const first = await http().patch(`/api/v1/seller/inventory/offline-sales/${created.body.sale.id}/void`)
      .set('Authorization', s.auth).send({ reason: 'Wrong quantity entered' }).expect(200);
    expect(first.body.sale.status).toBe('VOIDED');
    expect(first.body.replayed).toBe(false);
    const replay = await http().patch(`/api/v1/seller/inventory/offline-sales/${created.body.sale.id}/void`)
      .set('Authorization', s.auth).send({ reason: 'Wrong quantity entered' }).expect(200);
    expect(replay.body.replayed).toBe(true);

    const current = await prisma.inventory.findUnique({ where: { id: inventory.id } });
    expect(Number(current.onHand)).toBe(15);
    const reversals = await prisma.stockMovement.count({ where: { inventoryId: inventory.id, type: 'RETURN', reason: { contains: created.body.sale.id } } });
    expect(reversals).toBe(1);
    const persisted = await prisma.offlineSale.findUnique({ where: { id: created.body.sale.id } });
    expect(persisted).toMatchObject({ status: 'VOIDED', voidReason: 'Wrong quantity entered' });
  });

  it('requires a reason, blocks sales older than seven days and protects seller ownership', async () => {
    const owner = await seller();
    const other = await seller();
    await activateSeller(owner);
    await activateSeller(other);
    const item = await listing(owner);
    const inventory = await prisma.inventory.findFirst({ where: { listingId: item.id } });
    const created = await http().post('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', owner.auth)
      .send({ branchId: owner.branchId, reference: randomUUID(), items: [{ inventoryId: inventory.id, quantity: 1 }] })
      .expect(201);
    await http().patch(`/api/v1/seller/inventory/offline-sales/${created.body.sale.id}/void`)
      .set('Authorization', owner.auth).send({ reason: ' ' }).expect(400);
    await http().patch(`/api/v1/seller/inventory/offline-sales/${created.body.sale.id}/void`)
      .set('Authorization', other.auth).send({ reason: 'Wrong sale' }).expect(404);
    await prisma.offlineSale.update({
      where: { id: created.body.sale.id },
      data: { soldAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) },
    });
    await http().patch(`/api/v1/seller/inventory/offline-sales/${created.body.sale.id}/void`)
      .set('Authorization', owner.auth).send({ reason: 'Too late' }).expect(400);
    const unchanged = await prisma.inventory.findUnique({ where: { id: inventory.id } });
    expect(Number(unchanged.onHand)).toBe(4);
  });

  it('protects reserved stock and rejects duplicate offline-sale references with changed payloads', async () => {
    const s = await seller();
    await activateSeller(s);
    const item = await listing(s);
    const inventory = await prisma.inventory.findFirst({ where: { listingId: item.id } });
    await prisma.inventory.update({ where: { id: inventory.id }, data: { reserved: 4 } });
    const reference = randomUUID();
    const payload = {
      branchId: s.branchId,
      reference,
      items: [{ inventoryId: inventory.id, quantity: 1 }],
    };
    const first = await http().post('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', s.auth).send(payload).expect(201);
    expect(first.body.replayed).toBe(false);

    await http().post('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', s.auth)
      .send({ ...payload, items: [{ inventoryId: inventory.id, quantity: 2 }] })
      .expect(409);

    await http().post('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', s.auth)
      .send({ branchId: s.branchId, reference: randomUUID(), items: [{ inventoryId: inventory.id, quantity: 2 }] })
      .expect(409);
    const current = await prisma.inventory.findUnique({ where: { id: inventory.id } });
    expect(Number(current.onHand)).toBe(4);
    expect(Number(current.reserved)).toBe(4);
  });

  it('rejects offline sales from another seller and malformed sale requests', async () => {
    const owner = await seller();
    const other = await seller();
    await activateSeller(owner);
    await activateSeller(other);
    const item = await listing(owner);
    const inventory = await prisma.inventory.findFirst({ where: { listingId: item.id } });

    await http().post('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', other.auth)
      .send({ branchId: owner.branchId, reference: randomUUID(), items: [{ inventoryId: inventory.id, quantity: 1 }] })
      .expect(404);
    await http().post('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', owner.auth)
      .send({ branchId: owner.branchId, reference: randomUUID(), items: [] })
      .expect(400);
  });


  it('filters and paginates offline sales with totals that reconcile by status', async () => {
    const s = await seller();
    await activateSeller(s);
    const item = await listing(s);
    await http().post('/api/v1/seller/inventory/adjust').set('Authorization', s.auth).send({
      listingId: item.id, branchId: s.branchId, movement: 'PURCHASE',
      quantityDelta: 20, reason: 'Sales history fixture', operationId: randomUUID(),
    }).expect(201);
    const inventory = await prisma.inventory.findFirst({ where: { listingId: item.id } });
    await http().post('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', s.auth)
      .send({ branchId: s.branchId, reference: randomUUID(), items: [{ inventoryId: inventory.id, quantity: 2, unitPrice: 100 }] })
      .expect(201);
    const second = await http().post('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', s.auth)
      .send({ branchId: s.branchId, reference: randomUUID(), items: [{ inventoryId: inventory.id, quantity: 3, unitPrice: 120 }] })
      .expect(201);
    await http().patch(`/api/v1/seller/inventory/offline-sales/${second.body.sale.id}/void`)
      .set('Authorization', s.auth).send({ reason: 'History filter fixture' }).expect(200);

    const from = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const to = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const page = await http().get(`/api/v1/seller/inventory/offline-sales?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&product=Inventory&page=1&pageSize=1`)
      .set('Authorization', s.auth).expect(200);
    expect(page.body).toMatchObject({
      total: 2,
      page: 1,
      pageSize: 1,
      totals: { recordCount: 2, completedCount: 1, voidedCount: 1, completedAmount: 200, voidedAmount: 360 },
    });
    expect(page.body.items).toHaveLength(1);
    expect(page.body.items[0].lines[0].productName).toContain('Inventory Test');

    const secondPage = await http().get('/api/v1/seller/inventory/offline-sales?page=2&pageSize=1')
      .set('Authorization', s.auth).expect(200);
    expect(secondPage.body.items).toHaveLength(1);
    expect(secondPage.body.items[0].id).not.toBe(page.body.items[0].id);

    const other = await seller();
    const isolated = await http().get('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', other.auth).expect(200);
    expect(isolated.body.total).toBe(0);
    expect(isolated.body.items).toHaveLength(0);

    await http().get('/api/v1/seller/inventory/offline-sales?from=not-a-date')
      .set('Authorization', s.auth).expect(400);
    await http().get('/api/v1/seller/inventory/offline-sales?from=2026-12-20&to=2026-12-10')
      .set('Authorization', s.auth).expect(400);
  });

  // Integrated from PR #49.
  it('archives a listing after a completed offline sale while preserving its historical sale and stock ledger', async () => {
    const s = await seller();
    await activateSeller(s);
    const item = await listing(s);
    const inventory = await prisma.inventory.findFirst({ where: { listingId: item.id } });
    const reference = randomUUID();

    const recorded = await http().post('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', s.auth)
      .send({ branchId: s.branchId, reference, items: [{ inventoryId: inventory.id, quantity: 2, unitPrice: 150 }] })
      .expect(201);
    const saleId = recorded.body.sale.id;

    await http().delete(`/api/v1/seller/listings/${item.id}`)
      .set('Authorization', s.auth)
      .expect(204);

    const archived = await prisma.listing.findUnique({
      where: { id: item.id },
      select: { status: true, deletedAt: true },
    });
    expect(archived.status).toBe('ARCHIVED');
    expect(archived.deletedAt).toBeInstanceOf(Date);

    const historicalSale = await prisma.offlineSale.findUnique({
      where: { id: saleId },
      include: { lines: true },
    });
    // findUnique returns null (not undefined) when the row is gone, so toBeDefined() would wrongly pass.
    expect(historicalSale).not.toBeNull();
    expect(historicalSale.status).toBe('COMPLETED');
    expect(Number(historicalSale.totalAmount)).toBe(300);
    expect(historicalSale.lines).toHaveLength(1);
    expect(historicalSale.lines[0].inventoryId).toBe(inventory.id);
    expect(historicalSale.lines[0].sku).toBe(item.sku);
    expect(historicalSale.lines[0].productName).toBe(item.title);
    expect(Number(historicalSale.lines[0].quantity)).toBe(2);
    expect(Number(historicalSale.lines[0].unitPrice)).toBe(150);
    expect(Number(historicalSale.lines[0].lineTotal)).toBe(300);

    const saleHistory = await http().get('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', s.auth)
      .expect(200);
    expect(saleHistory.body.items.map((sale: { id: string }) => sale.id)).toContain(saleId);

    const movement = await prisma.stockMovement.findFirst({
      where: { inventoryId: inventory.id, type: 'SALE_OFFLINE' },
    });
    expect(movement).not.toBeNull();
    expect(Number(movement.onHandDelta)).toBe(-2);

    // An archived listing cannot be sold again; the rejected request writes nothing.
    await http().post('/api/v1/seller/inventory/offline-sales')
      .set('Authorization', s.auth)
      .send({ branchId: s.branchId, reference: randomUUID(), items: [{ inventoryId: inventory.id, quantity: 1 }] })
      .expect(404);
    expect(await prisma.offlineSale.count({ where: { sellerId: s.id } })).toBe(1);
    expect(await prisma.stockMovement.count({ where: { inventoryId: inventory.id, type: 'SALE_OFFLINE' } })).toBe(1);
  });

  // Integrated from PR #51.
  it('keeps decimal stock quantities reconciled to the append-only movement ledger', async () => {
    const s = await seller();
    const item = await listing(s);
    const inventory = await prisma.inventory.findFirst({ where: { listingId: item.id, branchId: s.branchId } });
    // Quantities are NUMERIC(12,3): count in whole thousandths so the comparison is exact integer arithmetic.
    const thousandths = (value: { toString(): string }) => Math.round(Number(value.toString()) * 1000);

    const purchase = await http().post('/api/v1/seller/inventory/adjust')
      .set('Authorization', s.auth)
      .send({ listingId: item.id, branchId: s.branchId, movement: 'PURCHASE', quantityDelta: 1.125, reason: 'Fractional supplier delivery', operationId: randomUUID() })
      .expect(201);
    expect(purchase.body.inventory.onHand).toBe(6.125);

    const correction = await http().post('/api/v1/seller/inventory/adjust')
      .set('Authorization', s.auth)
      .send({ listingId: item.id, branchId: s.branchId, movement: 'COUNT_CORRECTION', quantityDelta: -0.375, reason: 'Fractional count correction', operationId: randomUUID() })
      .expect(201);
    expect(correction.body.inventory.onHand).toBe(5.75);

    const movements = await prisma.stockMovement.findMany({ where: { inventoryId: inventory.id } });
    const current = await prisma.inventory.findUnique({ where: { id: inventory.id } });
    expect(movements.map((row: { type: string }) => row.type)).toEqual(expect.arrayContaining(['OPENING', 'ADJUSTMENT']));
    const ledgerTotal = movements.reduce((sum: number, row: { onHandDelta: { toString(): string } }) => sum + thousandths(row.onHandDelta), 0);
    expect(ledgerTotal).toBe(thousandths(current.onHand));
    expect(thousandths(current.onHand)).toBe(5750);

    // DTO precision validation rejects unsupported scale without changing stock or ledger.
    await http().post('/api/v1/seller/inventory/adjust')
      .set('Authorization', s.auth)
      .send({ listingId: item.id, branchId: s.branchId, movement: 'PURCHASE', quantityDelta: 0.0001, reason: 'Unsupported precision', operationId: randomUUID() })
      .expect(400);
    const afterRejected = await prisma.inventory.findUnique({ where: { id: inventory.id } });
    expect(thousandths(afterRejected.onHand)).toBe(5750);
    expect(await prisma.stockMovement.count({ where: { inventoryId: inventory.id } })).toBe(movements.length);

    // A different seller cannot mutate this listing's inventory.
    const other = await seller();
    await http().post('/api/v1/seller/inventory/adjust')
      .set('Authorization', other.auth)
      .send({ listingId: item.id, branchId: s.branchId, movement: 'PURCHASE', quantityDelta: 1, reason: 'Foreign tenant attempt', operationId: randomUUID() })
      .expect(404);
    const afterForeign = await prisma.inventory.findUnique({ where: { id: inventory.id } });
    expect(thousandths(afterForeign.onHand)).toBe(5750);
    expect(await prisma.stockMovement.count({ where: { inventoryId: inventory.id } })).toBe(movements.length);
  });
});
