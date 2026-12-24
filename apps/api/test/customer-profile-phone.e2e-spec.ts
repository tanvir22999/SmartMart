import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import request from 'supertest';

// Runs only against a throwaway database, never against DATABASE_URL.
const testDatabase = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabase)('Customer phone-change flow (FR-CUS-004, e2e)', () => {
  let app: INestApplication;
  let prisma: any;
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
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = () => request(app.getHttpServer());

  async function userWith(role: 'CUSTOMER' | 'BUSINESS') {
    const n = randomInt(10_000_000, 99_999_999);
    const email = `e2e-p-${n}-${Date.now()}@example.test`;
    emails.push(email);
    await prisma.user.create({
      data: {
        name: 'E2E User', email, phone: `+88016${n}`, passwordHash: await hash(password),
        status: 'ACTIVE', emailVerifiedAt: new Date(), phoneVerifiedAt: new Date(),
        roles: { create: { role } },
      },
    });
    const login = await http().post('/api/v1/auth/login').send({ identifier: email, password }).expect(200);
    return `Bearer ${login.body.accessToken}`;
  }

  it('stages nothing for a non-CUSTOMER account that requests a phone change', async () => {
    const auth = await userWith('BUSINESS');
    await http().post('/api/v1/customer/profile/contact-change').set('Authorization', auth)
      .send({ phone: '01712345678' }).expect(403);
    const row = await prisma.user.findFirst({ where: { email: emails[emails.length - 1] } });
    expect(row.pendingPhone).toBeNull();
  });

  it.each([
    ['01712345678', '+8801712345678'],
    ['+8801812345678', '+8801812345678'],
  ])('accepts %s and stages the normalised number %s', async (input, normalised) => {
    const auth = await userWith('CUSTOMER');
    await http().post('/api/v1/customer/profile/contact-change').set('Authorization', auth)
      .send({ phone: input }).expect(201);
    const row = await prisma.user.findFirst({ where: { email: emails[emails.length - 1] } });
    expect(row.pendingPhone).toBe(normalised);
  });

  it.each(['01212345678', '0171234567', '+88017123456789', 'abc', '\\+8801712345678'])(
    'rejects malformed number %s with 400 and stages nothing',
    async (phone) => {
      const auth = await userWith('CUSTOMER');
      await http().post('/api/v1/customer/profile/contact-change').set('Authorization', auth).send({ phone }).expect(400);
      const row = await prisma.user.findFirst({ where: { email: emails[emails.length - 1] } });
      expect(row.pendingPhone).toBeNull();
    },
  );

  it('refuses a request that supplies both or neither of email and phone', async () => {
    const auth = await userWith('CUSTOMER');
    await http().post('/api/v1/customer/profile/contact-change').set('Authorization', auth).send({}).expect(400);
    await http().post('/api/v1/customer/profile/contact-change').set('Authorization', auth)
      .send({ phone: '01712345678', email: 'both@example.test' }).expect(400);
  });
});
