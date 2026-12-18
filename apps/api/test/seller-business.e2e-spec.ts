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
    await prisma?.user.deleteMany({ where: { email: { in: emails } } });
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
});
