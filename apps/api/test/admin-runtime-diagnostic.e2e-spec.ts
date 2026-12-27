import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import request from 'supertest';

// TEMPORARY diagnostic e2e. Runs only against a throwaway database, never DATABASE_URL.
const testDatabase = process.env.TEST_DATABASE_URL;
const FLAG = 'ADMIN_MFA_RUNTIME_DIAGNOSTIC_ENABLED';
const URL = '/api/v1/admin/diagnostics/runtime-identity';

describe.skipIf(!testDatabase)('Admin runtime identity diagnostic (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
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
  });

  afterAll(async () => {
    delete process.env[FLAG];
    await app?.close();
  });
  beforeEach(() => { delete process.env[FLAG]; });

  const http = () => request(app.getHttpServer());

  async function login(role: 'CUSTOMER' | 'ADMIN') {
    const n = randomInt(10_000_000, 99_999_999);
    const email = `e2e-diag-${n}-${Date.now()}@example.test`;
    await prisma.user.create({
      data: {
        name: 'E2E User', email, phone: `+88016${n}`, passwordHash: await hash(password),
        status: 'ACTIVE', emailVerifiedAt: new Date(), phoneVerifiedAt: new Date(),
        roles: { create: { role } },
      },
    });
    const res = await http().post('/api/v1/auth/login').send({ identifier: email, password }).expect(200);
    return `Bearer ${res.body.accessToken}`;
  }

  it('is unavailable to an ADMIN when the flag is absent', async () => {
    const admin = await login('ADMIN');
    const res = await http().post(URL).set('Authorization', admin).expect(404);
    expect(res.body.currentUser).toBeUndefined();
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('is unavailable to an ADMIN when the flag is false', async () => {
    process.env[FLAG] = 'false';
    const admin = await login('ADMIN');
    await http().post(URL).set('Authorization', admin).expect(404);
  });

  it('rejects unauthenticated and non-ADMIN callers even with the flag on', async () => {
    process.env[FLAG] = 'true';
    await http().post(URL).expect(401);
    const customer = await login('CUSTOMER');
    await http().post(URL).set('Authorization', customer).expect(403);
  });

  it('is POST-only', async () => {
    process.env[FLAG] = 'true';
    const admin = await login('ADMIN');
    await http().get(URL).set('Authorization', admin).expect(404);
  });

  it('returns read-only runtime identity metadata to an ADMIN with no secrets', async () => {
    process.env[FLAG] = 'true';
    const admin = await login('ADMIN');
    const res = await http().post(URL).set('Authorization', admin).send({ sql: 'SELECT 1', role: 'postgres' }).expect(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.readOnlyTransaction).toEqual({ requested: true, verified: true });
    expect(res.body.singleBackendConnection.verified).toBe(true);
    expect(typeof res.body.identity.currentUser).toBe('string');
    expect(res.body.identity.database).toBe(new globalThis.URL(testDatabase!).pathname.slice(1));
    expect(Array.isArray(res.body.roleAttributes)).toBe(true);
    expect(res.body.userSession.table.exists).toBe(true);
    const json = JSON.stringify(res.body);
    expect(json).not.toContain(testDatabase!);
    expect(json).not.toMatch(/password|postgresql:\/\/|secretCiphertext|recoveryCodeHashes|e2e-access-secret/i);
  });

  it('rate limits repeated calls by the same ADMIN', async () => {
    process.env[FLAG] = 'true';
    const admin = await login('ADMIN');
    for (let i = 0; i < 5; i++) await http().post(URL).set('Authorization', admin).expect(200);
    const res = await http().post(URL).set('Authorization', admin).expect(429);
    expect(res.headers['cache-control']).toBe('no-store');
  });
});
