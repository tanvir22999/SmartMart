import { Test } from '@nestjs/testing';
import { INestApplication, ConflictException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { hash } from '@node-rs/argon2';
import request from 'supertest';
import { OrdersService } from '../src/orders/orders.service.js';
import { InventoryReservationService } from '../src/seller/reservation.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const testDatabase = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabase)('Multi-shop checkout integrity (PostgreSQL e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let orders: OrdersService;
  let reservations: InventoryReservationService;
  let categoryId: string;
  const password = 'Test-Password-123';
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabase;
    process.env.JWT_ACCESS_SECRET = 'e2e-access-secret-only';
    process.env.JWT_REFRESH_SECRET = 'e2e-refresh-secret-only';
    process.env.LOGIN_ATTEMPT_SECRET = 'e2e-login-attempt-secret-1234567890';
    const { AppModule } = await import('../src/app.module.js');
    const { configureApp } = await import('../src/configure-app.js');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    orders = app.get(OrdersService);
    reservations = app.get(InventoryReservationService);
    categoryId = (await prisma.category.findFirst({ where: { slug: 'grocery' } }))!.id;
  });

  afterAll(async () => { await app?.close(); });

  async function customer(phoneVerified = true) {
    const suffix = randomUUID();
    return prisma.user.create({
      data: {
        name: 'Checkout E2E Customer',
        email: `checkout-${suffix}@example.test`,
        phone: `+88018${Math.floor(10_000_000 + Math.random() * 89_999_999)}`,
        passwordHash: 'not-used-by-direct-service-test',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: phoneVerified ? new Date() : null,
        roles: { create: { role: 'CUSTOMER' } },
      },
    });
  }

  async function shopWithInventory(options: { stock?: string; methods?: Array<'PICKUP' | 'HOME_DELIVERY'> } = {}) {
    const suffix = randomUUID();
    const seller = await prisma.user.create({
      data: {
        name: 'Checkout E2E Seller', email: `seller-${suffix}@example.test`,
        phone: `+88019${Math.floor(10_000_000 + Math.random() * 89_999_999)}`,
        passwordHash: 'not-used-by-direct-service-test', status: 'ACTIVE',
        emailVerifiedAt: new Date(), phoneVerifiedAt: new Date(),
        roles: { create: { role: 'BUSINESS' } },
      },
    });
    await prisma.sellerProfile.create({
      data: { userId: seller.id, businessName: `Checkout Shop ${suffix.slice(0, 8)}`, status: 'APPROVED' },
    });
    const shop = await prisma.shop.create({
      data: { sellerId: seller.id, name: `Checkout Shop ${suffix.slice(0, 8)}`, slug: `checkout-${suffix}`, status: 'ACTIVE' },
    });
    const branch = await prisma.shopBranch.create({
      data: {
        shopId: shop.id, name: 'Main Branch', addressLine: '1 Test Road', district: 'Dhaka',
        area: 'Uttara', latitude: '23.87', longitude: '90.40', isPrimary: true,
        deliveryAvailable: (options.methods ?? ['PICKUP']).includes('HOME_DELIVERY'), status: 'ACTIVE',
      },
    });
    await prisma.branchDeliverySettings.create({
      data: {
        branchId: branch.id, methods: options.methods ?? ['PICKUP'],
        cashOnDeliveryEnabled: true,
        ...(options.methods?.includes('HOME_DELIVERY') ? {
          zones: { create: [{
            method: 'HOME_DELIVERY', district: 'Dhaka', area: 'Uttara',
            deliveryFee: '50.00', freeDeliveryThreshold: '500.00',
            estimatedMinMinutes: 30, estimatedMaxMinutes: 60, isActive: true,
          }] },
        } : {}),
      },
    });
    const product = await prisma.product.create({
      data: {
        categoryId, nameEn: `Checkout Product ${suffix.slice(0, 8)}`,
        nameBn: `চেকআউট পণ্য ${suffix.slice(0, 8)}`, status: 'ACTIVE', keywords: [],
        variants: { create: { variantKey: 'default', attributes: { color: 'black' }, unit: 'piece' } },
      },
      include: { variants: true },
    });
    const listing = await prisma.listing.create({
      data: {
        shopId: shop.id, variantId: product.variants[0].id, sku: `SKU-${suffix.slice(0, 12)}`,
        title: 'Checkout snapshot item', condition: 'NEW', regularPrice: '100.00',
        warranty: '12 months', returnDays: 7, returnPolicy: 'Unused only', status: 'ACTIVE',
      },
    });
    const inventory = await prisma.inventory.create({
      data: { listingId: listing.id, branchId: branch.id, onHand: options.stock ?? '5.000', reserved: '0.000' },
    });
    return { seller, shop, branch, listing, inventory };
  }

  async function addToCart(customerId: string, inventoryId: string, available = '5.000') {
    const cart = await prisma.cart.create({ data: { customerId } });
    await prisma.cartItem.create({
      data: {
        cartId: cart.id, inventoryId, quantity: '1.000',
        acceptedUnitPrice: '100.00', acceptedAvailable: available,
      },
    });
  }

  async function quoteAndPlace(customerId: string, shopIds: string[], key = randomUUID()) {
    const deliveries = shopIds.map((shopId) => ({ shopId, method: 'PICKUP' as const }));
    const preview = await orders.checkout(customerId, { idempotencyKey: key, deliveries });
    if (!('quote' in preview)) throw new Error('Expected checkout preview quote.');
    return orders.checkout(customerId, {
      idempotencyKey: key, deliveries,
      confirmGrandTotal: preview.quote!.grandTotal,
      quoteFingerprint: preview.quote!.quoteFingerprint,
    });
  }

  it('creates one parent checkout and exactly one seller order for each of three shops', async () => {
    const buyer = await customer();
    const shops = await Promise.all([shopWithInventory(), shopWithInventory(), shopWithInventory()]);
    for (const shop of shops) await addToCart(buyer.id, shop.inventory.id);
    const placed = await quoteAndPlace(buyer.id, shops.map((shop) => shop.shop.id));
    expect(placed.replayed).toBe(false);
    expect(placed.order!.sellerOrders).toHaveLength(3);
    expect(await prisma.customerOrder.count({ where: { customerId: buyer.id } })).toBe(1);
    for (const shop of shops) {
      const stock = await prisma.inventory.findUnique({ where: { id: shop.inventory.id } });
      expect(Number(stock!.onHand)).toBe(5);
      expect(Number(stock!.reserved)).toBe(1);
      expect(await prisma.stockMovement.count({ where: { inventoryId: shop.inventory.id, type: 'RESERVE' } })).toBe(1);
      expect(await prisma.inventoryReservation.count({ where: { inventoryId: shop.inventory.id, status: 'RESERVED' } })).toBe(1);
    }
  });

  it('rolls back the entire multi-shop checkout when one line has insufficient stock', async () => {
    const buyer = await customer();
    const first = await shopWithInventory();
    const second = await shopWithInventory({ stock: '0.000' });
    await addToCart(buyer.id, first.inventory.id);
    await addToCart(buyer.id, second.inventory.id, '1.000');
    await expect(orders.checkout(buyer.id, {
      idempotencyKey: randomUUID(),
      deliveries: [{ shopId: first.shop.id, method: 'PICKUP' }, { shopId: second.shop.id, method: 'PICKUP' }],
    })).rejects.toBeInstanceOf(ConflictException);
    expect(await prisma.customerOrder.count({ where: { customerId: buyer.id } })).toBe(0);
    expect(await prisma.sellerOrder.count({ where: { shopId: first.shop.id } })).toBe(0);
    expect(await prisma.stockMovement.count({ where: { inventoryId: first.inventory.id, source: 'ORDER' } })).toBe(0);
    expect(await prisma.cartItem.count({ where: { cart: { customerId: buyer.id } } })).toBe(2);
  });

  it('allows exactly one of 50 simultaneous customers to reserve the final unit', async () => {
    const stockOwner = await shopWithInventory({ stock: '1.000' });
    const buyers = await Promise.all(Array.from({ length: 50 }, () => customer()));
    await Promise.all(buyers.map((buyer) => addToCart(buyer.id, stockOwner.inventory.id, '1.000')));

    const requests = await Promise.all(buyers.map(async (buyer) => {
      const idempotencyKey = randomUUID();
      const deliveries = [{ shopId: stockOwner.shop.id, method: 'PICKUP' as const }];
      const preview = await orders.checkout(buyer.id, { idempotencyKey, deliveries });
      if (!('quote' in preview)) throw new Error('Expected quote for buyer.');
      return {
        buyerId: buyer.id, idempotencyKey, deliveries,
        confirmGrandTotal: preview.quote!.grandTotal,
        quoteFingerprint: preview.quote!.quoteFingerprint,
      };
    }));

    const outcomes = await Promise.allSettled(requests.map((request) =>
      orders.checkout(request.buyerId, request),
    ));
    const successes = outcomes.filter((outcome) => outcome.status === 'fulfilled');
    const failures = outcomes.filter((outcome) => outcome.status === 'rejected');
    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(49);
    const finalStock = await prisma.inventory.findUnique({ where: { id: stockOwner.inventory.id } });
    expect(Number(finalStock!.onHand)).toBe(1);
    expect(Number(finalStock!.reserved)).toBe(1);
    expect(await prisma.customerOrder.count({ where: { sellerOrders: { some: { shopId: stockOwner.shop.id } } } })).toBe(1);
    expect(await prisma.stockMovement.count({ where: { inventoryId: stockOwner.inventory.id, type: 'RESERVE' } })).toBe(1);
  });

  it('matches the SRS 100-parallel-request / 10-unit reservation acceptance test', async () => {
    const stockOwner = await shopWithInventory({ stock: '10.000' });
    const buyers = await Promise.all(Array.from({ length: 100 }, () => customer()));
    await Promise.all(buyers.map((buyer) => addToCart(buyer.id, stockOwner.inventory.id, '10.000')));
    const requests = await Promise.all(buyers.map(async (buyer) => {
      const idempotencyKey = randomUUID();
      const deliveries = [{ shopId: stockOwner.shop.id, method: 'PICKUP' as const }];
      const preview = await orders.checkout(buyer.id, { idempotencyKey, deliveries });
      if (!('quote' in preview)) throw new Error('Expected quote.');
      return {
        buyerId: buyer.id, idempotencyKey, deliveries,
        confirmGrandTotal: preview.quote!.grandTotal,
        quoteFingerprint: preview.quote!.quoteFingerprint,
      };
    }));
    const outcomes = await Promise.allSettled(requests.map((request) => orders.checkout(request.buyerId, request)));
    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(10);
    expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toHaveLength(90);
    const stock = await prisma.inventory.findUnique({ where: { id: stockOwner.inventory.id } });
    expect(Number(stock!.onHand)).toBe(10);
    expect(Number(stock!.reserved)).toBe(10);
    expect(await prisma.stockMovement.count({ where: { inventoryId: stockOwner.inventory.id, type: 'RESERVE' } })).toBe(10);
  });

  it('cancels one customer seller-order and releases all its reservations exactly once', async () => {
    const buyer = await apiUser('CUSTOMER');
    const stockOwner = await shopWithInventory();
    await addToCart(buyer.user.id, stockOwner.inventory.id);
    const key = randomUUID();
    const deliveries = [{ shopId: stockOwner.shop.id, method: 'PICKUP' as const }];
    const preview = await orders.checkout(buyer.user.id, { idempotencyKey: key, deliveries });
    if (!('quote' in preview)) throw new Error('Expected quote.');
    const placed = await http().post('/api/v1/me/orders').set('Authorization', buyer.auth).send({
      idempotencyKey: key, deliveries,
      confirmGrandTotal: preview.quote!.grandTotal,
      quoteFingerprint: preview.quote!.quoteFingerprint,
    }).expect(201);
    const sellerOrderId = placed.body.order.sellerOrders[0].id;
    const path = `/api/v1/me/orders/${placed.body.order.id}/seller-orders/${sellerOrderId}/cancel`;
    await http().post(path).set('Authorization', buyer.auth).send({ reason: 'Customer changed their mind' }).expect(201);
    await http().post(path).set('Authorization', buyer.auth).send({ reason: 'Customer changed their mind' })
      .expect(201).expect(({ body }) => expect(body.replayed).toBe(true));
    const stock = await prisma.inventory.findUnique({ where: { id: stockOwner.inventory.id } });
    expect(Number(stock!.onHand)).toBe(5);
    expect(Number(stock!.reserved)).toBe(0);
    expect(await prisma.inventoryReservation.count({ where: { customerId: buyer.user.id, status: 'RELEASED' } })).toBe(1);
    expect(await prisma.stockMovement.count({ where: { inventoryId: stockOwner.inventory.id, type: 'RELEASE' } })).toBe(1);
    expect((await prisma.customerOrder.findUnique({ where: { id: placed.body.order.id } })).status).toBe('CANCELLED');
  });

  it('records COD only after delivery and reports collected versus pending amounts', async () => {
    const buyer = await customer();
    const stockOwner = await shopWithInventory();
    await addToCart(buyer.id, stockOwner.inventory.id);
    const placed = await quoteAndPlace(buyer.id, [stockOwner.shop.id]);
    const sellerOrder = await prisma.sellerOrder.findFirst({ where: { orderId: placed.order!.id } });
    await expect(orders.collectCod(randomUUID(), sellerOrder!.id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(orders.collectCod(stockOwner.seller.id, sellerOrder!.id)).rejects.toBeInstanceOf(ConflictException);
    await prisma.sellerOrder.update({ where: { id: sellerOrder!.id }, data: { status: 'DELIVERED' } });
    const collected = await orders.collectCod(stockOwner.seller.id, sellerOrder!.id);
    expect(collected).toMatchObject({ paymentStatus: 'PAID', replayed: false, parentPaid: true });
    const replay = await orders.collectCod(stockOwner.seller.id, sellerOrder!.id);
    expect(replay).toMatchObject({ paymentStatus: 'PAID', replayed: true });
    const parent = await prisma.customerOrder.findUnique({ where: { id: placed.order!.id } });
    expect(parent.paymentStatus).toBe('PAID');
    expect(await orders.getCodSummary(stockOwner.seller.id)).toEqual({
      collected: { orderCount: 1, amount: '100.00' },
      pending: { orderCount: 0, amount: '0.00' },
    });
  });

  it('expires a pending COD reservation, releases stock and cancels its order', async () => {
    const buyer = await customer();
    const stockOwner = await shopWithInventory();
    await addToCart(buyer.id, stockOwner.inventory.id);
    const placed = await quoteAndPlace(buyer.id, [stockOwner.shop.id]);
    const reservation = await prisma.inventoryReservation.findFirst({
      where: { customerId: buyer.id, status: 'RESERVED' },
    });
    await prisma.inventoryReservation.update({
      where: { id: reservation!.id }, data: { expiresAt: new Date(Date.now() - 1_000) },
    });
    await reservations.expireDueReservations();
    const stock = await prisma.inventory.findUnique({ where: { id: stockOwner.inventory.id } });
    const parent = await prisma.customerOrder.findUnique({ where: { id: placed.order!.id } });
    const child = await prisma.sellerOrder.findFirst({ where: { orderId: parent!.id } });
    expect(Number(stock!.reserved)).toBe(0);
    expect((await prisma.inventoryReservation.findUnique({ where: { id: reservation!.id } }))!.status).toBe('EXPIRED');
    expect(child!.status).toBe('CANCELLED');
    expect(parent!.status).toBe('CANCELLED');
  });

  async function apiUser(role: 'CUSTOMER' | 'BUSINESS', phoneVerified = true) {
    const suffix = randomUUID();
    const user = await prisma.user.create({
      data: {
        name: 'Checkout API User', email: `checkout-api-${suffix}@example.test`,
        phone: `+88017${Math.floor(10_000_000 + Math.random() * 89_999_999)}`,
        passwordHash: await hash(password), status: 'ACTIVE',
        emailVerifiedAt: new Date(), phoneVerifiedAt: phoneVerified ? new Date() : null,
        roles: { create: { role } },
      },
    });
    const login = await http().post('/api/v1/auth/login')
      .send({ identifier: user.email, password }).expect(200);
    return { user, auth: `Bearer ${login.body.accessToken}` };
  }

  it('protects the checkout endpoint and enforces customer role and verified phone', async () => {
    const shop = await shopWithInventory();
    await http().post('/api/v1/me/orders').send({
      idempotencyKey: randomUUID(), deliveries: [{ shopId: shop.shop.id, method: 'PICKUP' }],
    }).expect(401);

    const business = await apiUser('BUSINESS');
    await http().post('/api/v1/me/orders').set('Authorization', business.auth).send({
      idempotencyKey: randomUUID(), deliveries: [{ shopId: shop.shop.id, method: 'PICKUP' }],
    }).expect(403);

    const unverified = await apiUser('CUSTOMER', false);
    await addToCart(unverified.user.id, shop.inventory.id);
    const response = await http().post('/api/v1/me/orders').set('Authorization', unverified.auth).send({
      idempotencyKey: randomUUID(), deliveries: [{ shopId: shop.shop.id, method: 'PICKUP' }],
    }).expect(400);
    expect(response.body.code ?? response.body.message).toBeTruthy();
    expect(await prisma.customerOrder.count({ where: { customerId: unverified.user.id } })).toBe(0);
  });

  it('never reads another customer cart or accepts an unowned delivery address', async () => {
    const shop = await shopWithInventory({ methods: ['HOME_DELIVERY', 'PICKUP'] });
    const cartOwner = await apiUser('CUSTOMER');
    const stranger = await apiUser('CUSTOMER');
    await addToCart(cartOwner.user.id, shop.inventory.id);

    await http().post('/api/v1/me/orders').set('Authorization', stranger.auth).send({
      idempotencyKey: randomUUID(), deliveries: [{ shopId: shop.shop.id, method: 'PICKUP' }],
    }).expect(400);
    expect(await prisma.customerOrder.count({ where: { customerId: stranger.user.id } })).toBe(0);

    const foreignAddress = await prisma.customerAddress.create({
      data: {
        userId: cartOwner.user.id, recipient: 'Cart Owner', phone: '+8801712345678',
        district: 'Dhaka', area: 'Uttara', line: 'Private address', isDefault: true,
      },
    });
    const buyer = await apiUser('CUSTOMER');
    await addToCart(buyer.user.id, shop.inventory.id);
    const response = await http().post('/api/v1/me/orders').set('Authorization', buyer.auth).send({
      idempotencyKey: randomUUID(), addressId: foreignAddress.id,
      deliveries: [{ shopId: shop.shop.id, method: 'HOME_DELIVERY' }],
    }).expect(404);
    expect(response.body.message).toBeTruthy();
  });

  it('requires cart acknowledgement when the live price or available stock changes', async () => {
    const shop = await shopWithInventory();
    const buyer = await apiUser('CUSTOMER');
    await addToCart(buyer.user.id, shop.inventory.id);
    await prisma.listing.update({ where: { id: shop.listing.id }, data: { regularPrice: '125.00' } });
    const priceResponse = await http().post('/api/v1/me/orders').set('Authorization', buyer.auth).send({
      idempotencyKey: randomUUID(), deliveries: [{ shopId: shop.shop.id, method: 'PICKUP' }],
    }).expect(409);
    expect(priceResponse.body.code ?? priceResponse.body.message).toBeTruthy();

    await prisma.listing.update({ where: { id: shop.listing.id }, data: { regularPrice: '100.00' } });
    await prisma.cartItem.updateMany({
      where: { cart: { customerId: buyer.user.id } }, data: { acceptedUnitPrice: '100.00', acceptedAvailable: '5.000' },
    });
    await prisma.inventory.update({ where: { id: shop.inventory.id }, data: { reserved: '1.000' } });
    const stockResponse = await http().post('/api/v1/me/orders').set('Authorization', buyer.auth).send({
      idempotencyKey: randomUUID(), deliveries: [{ shopId: shop.shop.id, method: 'PICKUP' }],
    }).expect(409);
    expect(stockResponse.body.code ?? stockResponse.body.message).toBeTruthy();
    expect(await prisma.customerOrder.count({ where: { customerId: buyer.user.id } })).toBe(0);
  });

  it('rejects an unverified phone and an address owned by another customer', async () => {
    const owner = await customer();
    const unverified = await customer(false);
    const stockOwner = await shopWithInventory({ methods: ['HOME_DELIVERY', 'PICKUP'] });
    await addToCart(unverified.id, stockOwner.inventory.id);
    await expect(orders.checkout(unverified.id, {
      idempotencyKey: randomUUID(), deliveries: [{ shopId: stockOwner.shop.id, method: 'PICKUP' }],
    })).rejects.toMatchObject({ response: expect.objectContaining({ code: 'PHONE_NOT_VERIFIED' }) });

    const buyer = await customer();
    await addToCart(buyer.id, stockOwner.inventory.id);
    const address = await prisma.customerAddress.create({
      data: {
        userId: owner.id, recipient: 'Other User', phone: '+8801712345678',
        district: 'Dhaka', area: 'Uttara', line: 'Other address', isDefault: true,
      },
    });
    await expect(orders.checkout(buyer.id, {
      idempotencyKey: randomUUID(), addressId: address.id,
      deliveries: [{ shopId: stockOwner.shop.id, method: 'HOME_DELIVERY' }],
    })).rejects.toBeInstanceOf(NotFoundException);
  });
});
