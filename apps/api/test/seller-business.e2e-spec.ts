import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import request from 'supertest';

// Runs only against a throwaway database, never against DATABASE_URL.
const testDatabase = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabase)('Seller business registration (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  let categoryId: string;
  const password = 'Test-Password-123';
  const productIds: string[] = [];
  const emails: string[] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabase;
    process.env.JWT_ACCESS_SECRET = 'e2e-access-secret-only';
    process.env.JWT_REFRESH_SECRET = 'e2e-refresh-secret-only';
    process.env.LOGIN_ATTEMPT_SECRET = 'e2e-login-attempt-secret-1234567890';

    const { AppModule } = await import('../src/app.module.js');
    const { configureApp } = await import('../src/configure-app.js');
    const { PrismaService } = await import('../src/prisma/prisma.service.js');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    const ownedUsers = await prisma?.user.findMany({
      where: { email: { in: emails } },
      select: { id: true },
    });
    const ownerIds = ownedUsers?.map((user: { id: string }) => user.id) ?? [];
    if (ownerIds.length) {
      await prisma?.listingMedia.deleteMany({
        where: { file: { ownerUserId: { in: ownerIds } } },
      });
      await prisma?.storedFile.deleteMany({
        where: { ownerUserId: { in: ownerIds } },
      });
    }
    await prisma?.user.deleteMany({ where: { email: { in: emails } } });
    await prisma?.product.deleteMany({ where: { id: { in: productIds } } });
    await app?.close();
  });

  async function signedInUser() {
    const n = randomInt(10_000_000, 99_999_999);
    const email = `e2e-${n}-${Date.now()}@example.test`;
    emails.push(email);
    const user = await prisma.user.create({
      data: {
        name: 'E2E User',
        email,
        phone: `+88017${n}`,
        passwordHash: await hash(password),
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
        roles: { create: { role: 'CUSTOMER' } },
      },
    });
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: email, password })
      .expect(200);
    return { id: user.id, auth: `Bearer ${login.body.accessToken}` };
  }

  const business = (over: Record<string, unknown> = {}) => ({
    ownerName: 'Rahim Uddin',
    businessName: 'রহিম স্টোর',
    businessEmail: 'Shop@Example.test',
    businessPhone: '01712345678',
    addressLine: '12 Station Road',
    district: 'Dhaka',
    area: 'Mirpur',
    latitude: 23.8041,
    longitude: 90.3667,
    categoryId,
    acceptAgreement: true,
    ...over,
  });

  it('lists active categories only, in the chosen language', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/categories?lang=en')
      .expect(200);
    const names = response.body.map((c: { name: string }) => c.name);
    expect(names).toContain('Grocery');
    expect(names).not.toContain('Restricted goods');
    categoryId = response.body[0].id;
  });

  it('requires a signed-in user', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/seller/business')
      .send(business())
      .expect(401);
    await request(app.getHttpServer()).get('/seller/business').expect(401);
  });

  it('rejects a customer without a business', async () => {
    const user = await signedInUser();
    await request(app.getHttpServer())
      .get('/api/v1/seller/business')
      .set('Authorization', user.auth)
      .expect(403);
  });

  it.each([
    ['missing agreement', { acceptAgreement: false }],
    ['blank name', { businessName: '   ' }],
    ['bad phone', { businessPhone: '12345' }],
    ['bad latitude', { latitude: 123 }],
    ['unknown category', { categoryId: '00000000-0000-4000-8000-000000000000' }],
    ['unexpected field', { status: 'APPROVED' }],
  ])('rejects invalid input: %s', async (_label, over) => {
    const user = await signedInUser();
    await request(app.getHttpServer())
      .post('/api/v1/seller/business')
      .set('Authorization', user.auth)
      .send(business(over))
      .expect(400);
    expect(
      await prisma.sellerProfile.count({ where: { userId: user.id } }),
    ).toBe(0);
  });

  it('creates a draft business, shop and primary branch once', async () => {
    const user = await signedInUser();
    const created = await request(app.getHttpServer())
      .post('/api/v1/seller/business')
      .set('Authorization', user.auth)
      .send(business())
      .expect(201);

    expect(created.body.status).toBe('DRAFT');
    expect(created.body.businessPhone).toBe('+8801712345678');
    expect(created.body.businessEmail).toBe('shop@example.test');
    expect(created.body.shops).toHaveLength(1);
    expect(created.body.shops[0].status).toBe('DRAFT');
    expect(created.body.shops[0].branches).toHaveLength(1);
    expect(created.body.shops[0].branches[0].isPrimary).toBe(true);

    expect(
      await prisma.userRole.count({
        where: { userId: user.id, role: 'BUSINESS' },
      }),
    ).toBe(1);
    expect(
      await prisma.consentRecord.count({
        where: { userId: user.id, type: 'SELLER_AGREEMENT' },
      }),
    ).toBe(1);

    await request(app.getHttpServer())
      .post('/api/v1/seller/business')
      .set('Authorization', user.auth)
      .send(business())
      .expect(409);
    expect(await prisma.shop.count({ where: { sellerId: user.id } })).toBe(1);
  });

  it('keeps each seller to their own data and flags duplicate names', async () => {
    const first = await signedInUser();
    const second = await signedInUser();
    const name = `Duplicate ${Date.now()}`;

    const [firstSubmission, secondSubmission] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/seller/business')
        .set('Authorization', first.auth)
        .send(business({ businessName: name, ownerName: 'First Owner' })),
      request(app.getHttpServer())
        .post('/api/v1/seller/business')
        .set('Authorization', second.auth)
        .send(business({ businessName: name, ownerName: 'Second Owner' })),
    ]);
    expect(firstSubmission.status).toBe(201);
    expect(secondSubmission.status).toBe(201);

    const mine = await request(app.getHttpServer())
      .get('/api/v1/seller/business')
      .set('Authorization', second.auth)
      .expect(200);
    expect(mine.body.ownerName).toBe('Second Owner');

    const flags = await prisma.sellerProfile.findMany({
      where: { userId: { in: [first.id, second.id] } },
      select: { userId: true, nameFlagged: true },
    });
    expect(flags.map((f: any) => f.nameFlagged).sort()).toEqual([false, true]);
  });
  it('lets a seller manage seven-day opening hours, closures and delivery only for their own branch', async () => {
    const user = await signedInUser();
    const created = await request(app.getHttpServer())
      .post('/api/v1/seller/business')
      .set('Authorization', user.auth)
      .send(business())
      .expect(201);
    const branchId = created.body.shops[0].branches[0].id;
    const openingHours = Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek, isClosed: dayOfWeek === 5,
      ...(dayOfWeek === 5 ? {} : { opensAt: '09:00', closesAt: '18:00' }),
    }));
    const startsAt = new Date(Date.now() + 60_000).toISOString();
    const endsAt = new Date(Date.now() + 3_600_000).toISOString();

    const saved = await request(app.getHttpServer())
      .patch(`/api/v1/seller/business/branches/${branchId}/schedule`)
      .set('Authorization', user.auth)
      .send({ openingHours, closures: [{ startsAt, endsAt, reason: 'Holiday' }], deliveryAvailable: true })
      .expect(200);
    expect(saved.body.openingHours).toHaveLength(7);
    expect(saved.body.closures).toHaveLength(1);
    expect(saved.body.deliveryAvailable).toBe(true);

    await request(app.getHttpServer())
      .patch('/api/v1/seller/business/branches/00000000-0000-4000-8000-000000000000/schedule')
      .set('Authorization', user.auth)
      .send({ openingHours })
      .expect(404);
  });

  it('rejects an incomplete weekly schedule', async () => {
    const user = await signedInUser();
    const created = await request(app.getHttpServer())
      .post('/api/v1/seller/business')
      .set('Authorization', user.auth)
      .send(business())
      .expect(201);
    const branchId = created.body.shops[0].branches[0].id;
    await request(app.getHttpServer())
      .patch(`/api/v1/seller/business/branches/${branchId}/schedule`)
      .set('Authorization', user.auth)
      .send({ openingHours: [{ dayOfWeek: 0, isClosed: true }] })
      .expect(400);
  });

  it('saves seller-owned branch delivery methods, areas, fees, ETA and product exceptions', async () => {
    const user = await signedInUser();
    const created = await request(app.getHttpServer())
      .post('/api/v1/seller/business')
      .set('Authorization', user.auth)
      .send(business({ businessName: `Delivery Shop ${randomInt(100000, 999999)}` }))
      .expect(201);
    const branchId = created.body.shops[0].branches[0].id;

    const product = await prisma.product.create({
      data: {
        categoryId,
        nameEn: 'Delivery exception test product',
        status: 'ACTIVE',
        variants: { create: { variantKey: 'default', attributes: {} } },
      },
      include: { variants: true },
    });
    productIds.push(product.id);
    const listing = await prisma.listing.create({
      data: {
        shopId: created.body.shops[0].id,
        variantId: product.variants[0].id,
        sku: `DLV-${randomInt(100000, 999999)}`,
        title: 'Delivery exception test item',
        regularPrice: '120.00',
      },
    });
    const inventory = await prisma.inventory.create({
      data: { listingId: listing.id, branchId, onHand: 5 },
    });

    const payload = {
      methods: ['HOME_DELIVERY', 'PICKUP', 'COURIER'],
      defaultFreeDeliveryThreshold: '1000.00',
      estimatedMinMinutes: 60,
      estimatedMaxMinutes: 180,
      zones: [
        {
          method: 'HOME_DELIVERY',
          district: 'Dhaka',
          area: 'Mirpur',
          deliveryFee: '60.00',
          freeDeliveryThreshold: '1500.00',
          estimatedMinMinutes: 45,
          estimatedMaxMinutes: 90,
          isActive: true,
        },
        {
          method: 'COURIER',
          district: 'Dhaka',
          area: 'Mirpur',
          deliveryFee: '100.00',
          isActive: true,
        },
      ],
      productExceptions: [
        { inventoryId: inventory.id, blockedMethods: ['COURIER'] },
      ],
    };

    const saved = await request(app.getHttpServer())
      .patch(`/api/v1/seller/business/branches/${branchId}/delivery-settings`)
      .set('Authorization', user.auth)
      .send(payload)
      .expect(200);
    expect(saved.body.deliveryAvailable).toBe(true);
    expect(saved.body.settings.methods).toEqual(payload.methods);
    expect(saved.body.settings.zones).toHaveLength(2);
    expect(saved.body.inventoryItems[0]).toMatchObject({
      inventoryId: inventory.id,
      blockedMethods: ['COURIER'],
    });

    const loaded = await request(app.getHttpServer())
      .get(`/api/v1/seller/business/branches/${branchId}/delivery-settings`)
      .set('Authorization', user.auth)
      .expect(200);
    expect(loaded.body.settings.defaultFreeDeliveryThreshold).toBe('1000');
    expect(loaded.body.inventoryItems[0].blockedMethods).toEqual(['COURIER']);

    const other = await signedInUser();
    const otherBusiness = await request(app.getHttpServer())
      .post('/api/v1/seller/business')
      .set('Authorization', other.auth)
      .send(business({ businessName: `Other Shop ${randomInt(100000, 999999)}` }))
      .expect(201);
    expect(otherBusiness.body.shops[0].branches[0].id).not.toBe(branchId);

    // Seller B cannot mutate Seller A's media by guessing both listing and media IDs.
    const uploadedFile = await prisma.storedFile.create({
      data: {
        ownerUserId: user.id,
        objectKey: `e2e-media/${randomInt(100000, 999999)}.png`,
        mime: 'image/png',
        sizeBytes: 32,
        status: 'UPLOADED',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    const attached = await request(app.getHttpServer())
      .post(`/api/v1/seller/listings/${listing.id}/media/images`)
      .set('Authorization', user.auth)
      .send({ fileId: uploadedFile.id, altText: 'Seller A original product image' })
      .expect(201);
    const mediaId = attached.body.media[0].id;
    const beforeMedia = await prisma.listingMedia.findUnique({
      where: { id: mediaId },
      select: { listingId: true, fileId: true, altText: true, sortOrder: true, isCover: true },
    });
    await request(app.getHttpServer())
      .patch(`/api/v1/seller/listings/${listing.id}/media/${mediaId}`)
      .set('Authorization', other.auth)
      .send({ altText: 'Seller B changed this' })
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/api/v1/seller/listings/${listing.id}/media/${mediaId}`)
      .set('Authorization', other.auth)
      .expect(404);
    // Seller-private listing detail (including its media metadata) is tenant-scoped.
    await request(app.getHttpServer())
      .get(`/api/v1/seller/listings/${listing.id}`)
      .set('Authorization', other.auth)
      .expect(404);
    const afterMedia = await prisma.listingMedia.findUnique({
      where: { id: mediaId },
      select: { listingId: true, fileId: true, altText: true, sortOrder: true, isCover: true },
    });
    expect(afterMedia).toEqual(beforeMedia);
    expect(await prisma.storedFile.findUnique({
      where: { id: uploadedFile.id },
      select: { ownerUserId: true, status: true, expiresAt: true },
    })).toMatchObject({ ownerUserId: user.id, status: 'UPLOADED', expiresAt: null });

    await request(app.getHttpServer())
      .get(`/api/v1/seller/business/branches/${branchId}/delivery-settings`)
      .set('Authorization', other.auth)
      .expect(404);

    // Direct-ID attacks must be rejected by the service/query layer, not the UI.
    const foreignSchedule = Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek, isClosed: false, opensAt: '10:00', closesAt: '20:00',
    }));
    await request(app.getHttpServer())
      .patch(`/api/v1/seller/business/branches/${branchId}/schedule`)
      .set('Authorization', other.auth)
      .send({ openingHours: foreignSchedule, deliveryAvailable: false })
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/api/v1/seller/business/branches/${branchId}/delivery-settings`)
      .set('Authorization', other.auth)
      .send(payload)
      .expect(404);

    // Direct listing and inventory identifiers cannot be used to read or mutate Seller A's records.
    const foreignInventory = await request(app.getHttpServer())
      .get('/api/v1/seller/inventory')
      .query({ branchId })
      .set('Authorization', other.auth)
      .expect(200);
    expect(foreignInventory.body.total).toBe(0);
    await request(app.getHttpServer())
      .get(`/api/v1/seller/inventory/${inventory.id}/movements`)
      .set('Authorization', other.auth)
      .expect(404);
    await request(app.getHttpServer())
      .patch(`/api/v1/seller/inventory/${inventory.id}/threshold`)
      .set('Authorization', other.auth)
      .send({ threshold: 99 })
      .expect(404);
    await request(app.getHttpServer())
      .get(`/api/v1/seller/listings/${listing.id}`)
      .set('Authorization', other.auth)
      .expect(404);
    const foreignSales = await request(app.getHttpServer())
      .get('/api/v1/seller/inventory/offline-sales')
      .query({ branchId })
      .set('Authorization', other.auth)
      .expect(200);
    expect(foreignSales.body.total).toBe(0);

    // Failed cross-tenant writes must leave Seller A's persisted records unchanged.
    const [persistedBranch, persistedSettings, persistedInventoryException] = await Promise.all([
      prisma.shopBranch.findUnique({
        where: { id: branchId },
        select: { deliveryAvailable: true, openingHours: { orderBy: { dayOfWeek: 'asc' } } },
      }),
      prisma.branchDeliverySettings.findUnique({ where: { branchId }, select: { methods: true } }),
      prisma.inventoryDeliveryException.findUnique({ where: { inventoryId: inventory.id }, select: { blockedMethods: true } }),
    ]);
    expect(persistedBranch.deliveryAvailable).toBe(true);
    expect(persistedBranch.openingHours).toHaveLength(0);
    expect(persistedSettings.methods).toEqual(payload.methods);
    expect(persistedInventoryException.blockedMethods).toEqual(['COURIER']);
  });

  it('rejects a delivery zone for a method not enabled at the branch', async () => {
    const user = await signedInUser();
    const created = await request(app.getHttpServer())
      .post('/api/v1/seller/business')
      .set('Authorization', user.auth)
      .send(business({ businessName: `Invalid Delivery Shop ${randomInt(100000, 999999)}` }))
      .expect(201);
    const branchId = created.body.shops[0].branches[0].id;

    await request(app.getHttpServer())
      .patch(`/api/v1/seller/business/branches/${branchId}/delivery-settings`)
      .set('Authorization', user.auth)
      .send({
        methods: ['PICKUP'],
        defaultFreeDeliveryThreshold: null,
        estimatedMinMinutes: null,
        estimatedMaxMinutes: null,
        zones: [{
          method: 'COURIER', district: 'Dhaka', area: 'Uttara',
          deliveryFee: '80.00', isActive: true,
        }],
        productExceptions: [],
      })
      .expect(400);

    expect(await prisma.branchDeliverySettings.count({ where: { branchId } })).toBe(0);
  });


  it('updates branch map coordinates only for the owning seller', async () => {
    const owner = await signedInUser();
    const other = await signedInUser();
    const ownerBusiness = await request(app.getHttpServer())
      .post('/api/v1/seller/business')
      .set('Authorization', owner.auth)
      .send(business({ businessName: `Location Owner ${randomInt(100000, 999999)}` }))
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/v1/seller/business')
      .set('Authorization', other.auth)
      .send(business({ businessName: `Location Other ${randomInt(100000, 999999)}` }))
      .expect(201);

    const branchId = ownerBusiness.body.shops[0].branches[0].id;
    const before = await prisma.shopBranch.findUnique({
      where: { id: branchId },
      select: { latitude: true, longitude: true },
    });

    await request(app.getHttpServer())
      .patch(`/api/v1/seller/branches/${branchId}`)
      .set('Authorization', other.auth)
      .send({ latitude: 23.8103, longitude: 90.4125 })
      .expect(404);

    const afterDenied = await prisma.shopBranch.findUnique({
      where: { id: branchId },
      select: { latitude: true, longitude: true },
    });
    expect(Number(afterDenied.latitude)).toBe(Number(before.latitude));
    expect(Number(afterDenied.longitude)).toBe(Number(before.longitude));

    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/seller/branches/${branchId}`)
      .set('Authorization', owner.auth)
      .send({ latitude: 23.8103, longitude: 90.4125 })
      .expect(200);
    expect(updated.body.branchId).toBe(branchId);
    expect(Number(updated.body.latitude)).toBeCloseTo(23.8103, 6);
    expect(Number(updated.body.longitude)).toBeCloseTo(90.4125, 6);

    const persisted = await prisma.shopBranch.findUnique({
      where: { id: branchId },
      select: { latitude: true, longitude: true },
    });
    expect(Number(persisted.latitude)).toBeCloseTo(23.8103, 6);
    expect(Number(persisted.longitude)).toBeCloseTo(90.4125, 6);

    await request(app.getHttpServer())
      .patch(`/api/v1/seller/branches/${branchId}`)
      .set('Authorization', owner.auth)
      .send({ latitude: 91, longitude: 90.4125 })
      .expect(400);
    const afterInvalid = await prisma.shopBranch.findUnique({
      where: { id: branchId },
      select: { latitude: true, longitude: true },
    });
    expect(Number(afterInvalid.latitude)).toBeCloseTo(23.8103, 6);
    expect(Number(afterInvalid.longitude)).toBeCloseTo(90.4125, 6);
  });

});
