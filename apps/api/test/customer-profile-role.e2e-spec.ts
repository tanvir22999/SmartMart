import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import request from 'supertest';

// Runs only against a disposable database supplied by CI.
const testDatabase = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabase)('Customer profile role access (FR-CUS-004, e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  const ids: string[] = [];
  const tag = `customer-profile-role-${Date.now()}`;
  const password = 'Customer-Role-Test-123';
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabase;
    process.env.JWT_ACCESS_SECRET = 'e2e-access-secret-only';
    process.env.JWT_REFRESH_SECRET = 'e2e-refresh-secret-only';
    process.env.LOGIN_ATTEMPT_SECRET = 'e2e-login-attempt-secret-1234567890';

    const { AppModule } = await import('../src/app.module.js');
    const { configureApp } = await import('../src/configure-app.js');
    const { PrismaService } = await import('../src/prisma/prisma.service.js');
    const { EmailOtpService } = await import('../src/auth/email-otp.service.js');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailOtpService)
      .useValue({ sendOtpEmail: async () => true })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (ids.length) await prisma?.user.deleteMany({ where: { id: { in: ids } } });
    await app?.close();
  });

  async function makeUser(label: string, role: 'CUSTOMER' | 'BUSINESS' | 'ADMIN') {
    const email = `${tag}-${label}@example.test`;
    const n = randomInt(10_000_000, 99_999_999);
    const user = await prisma.user.create({
      data: {
        name: `Profile ${label}`,
        email,
        phone: `+88017${n}`,
        passwordHash: await hash(password),
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
        roles: { create: { role } },
      },
    });
    ids.push(user.id);
    const login = await http().post('/api/v1/auth/login')
      .send({ identifier: email, password }).expect(200);
    return { id: user.id as string, auth: `Bearer ${login.body.accessToken}` };
  }

  const profile = () => http().get('/api/v1/customer/profile');
  const update = (auth?: string) => {
    const req = http().patch('/api/v1/customer/profile');
    return (auth ? req.set('Authorization', auth) : req).send({ name: 'Updated Customer Name' });
  };
  const contactChange = (auth?: string) => {
    const req = http().post('/api/v1/customer/profile/contact-change');
    return (auth ? req.set('Authorization', auth) : req)
      .send({ email: `${tag}-new-contact@example.test` });
  };

  it('requires authentication on every customer profile endpoint', async () => {
    await profile().expect(401);
    await update().expect(401);
    await contactChange().expect(401);
  });

  it.each(['BUSINESS', 'ADMIN'] as const)('denies %s access to profile read, update and contact change', async (role) => {
    const user = await makeUser(role.toLowerCase(), role);
    await profile().set('Authorization', user.auth).expect(403);
    await update(user.auth).expect(403);
    await contactChange(user.auth).expect(403);
  });

  it('allows a CUSTOMER to read and update only their own profile and request contact verification', async () => {
    const customer = await makeUser('customer', 'CUSTOMER');
    const other = await makeUser('other-customer', 'CUSTOMER');

    const own = await profile().set('Authorization', customer.auth).expect(200);
    expect(own.body.id).toBe(customer.id);
    expect(own.body.id).not.toBe(other.id);

    const changed = await update(customer.auth).expect(200);
    expect(changed.body.name).toBe('Updated Customer Name');

    await contactChange(customer.auth).expect(200);
    const saved = await prisma.user.findUnique({
      where: { id: customer.id },
      select: { email: true, pendingEmail: true },
    });
    expect(saved.email).toBe(`${tag}-customer@example.test`);
    expect(saved.pendingEmail).toBe(`${tag}-new-contact@example.test`);
  });
});
