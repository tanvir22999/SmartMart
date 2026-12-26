import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { totpAt } from '../src/admin/admin-totp.js';

// Runs only against the disposable CI database.
const testDatabase = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabase)('Administrator MFA and access gate (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  let storageDir: string;
  const email = `admin-mfa-${randomInt(1_000_000, 9_999_999)}-${Date.now()}@example.test`;
  const customerEmail = `admin-customer-${randomInt(1_000_000, 9_999_999)}-${Date.now()}@example.test`;
  const password = 'Test-Password-123';

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), 'smartmart-admin-mfa-e2e-'));
    process.env.STORAGE_DIR = storageDir;
    process.env.DATABASE_URL = testDatabase;
    process.env.JWT_ACCESS_SECRET = 'e2e-admin-access-secret-only';
    process.env.JWT_REFRESH_SECRET = 'e2e-admin-refresh-secret-only';
    process.env.LOGIN_ATTEMPT_SECRET = 'e2e-admin-mfa-attempt-secret-1234567890';
    process.env.ADMIN_MFA_ENCRYPTION_KEY = 'a'.repeat(64);
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;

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
    await prisma?.user.deleteMany({ where: { email: { in: [email, customerEmail] } } });
    await app?.close();
    await rm(storageDir, { recursive: true, force: true });
  });

  it('requires TOTP before admin APIs and supports one-time recovery codes', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Admin E2E',
        email,
        phone: `+88019${randomInt(10_000_000, 99_999_999)}`,
        passwordHash: await hash(password),
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
        roles: { create: { role: 'ADMIN' } },
      },
    });

    const login = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ identifier: email, password })
      .expect(200);
    const auth = `Bearer ${login.body.accessToken}`;
    const http = () => request(app.getHttpServer());

    // Every registered admin API controller is gated; MFA bootstrap endpoints remain available.
    await http().get('/api/v1/admin/users').set('Authorization', auth).expect(401);
    await http().get('/api/v1/admin/dashboard').set('Authorization', auth).expect(401);
    await http().get('/api/v1/admin/audit-logs').set('Authorization', auth).expect(401);
    await http().get('/api/v1/admin/verifications').set('Authorization', auth).expect(401);
    await http().get('/api/v1/admin/products').set('Authorization', auth).expect(401);
    // The obsolete role-only probe is gone: it must not exist before MFA verification.
    await http().get('/api/v1/auth/admin-test').set('Authorization', auth).expect(404);
    const initial = await http().get('/api/v1/admin/auth/mfa/status')
      .set('Authorization', auth).expect(200);
    expect(initial.body.enabled).toBe(false);

    await http().post('/api/v1/admin/auth/mfa/setup')
      .set('Authorization', auth)
      .send({ password: 'incorrect-current-password' })
      .expect(401);
    expect(await prisma.adminMfa.findUnique({ where: { userId: user.id } })).toBeNull();

    const setup = await http().post('/api/v1/admin/auth/mfa/setup')
      .set('Authorization', auth)
      .send({ password })
      .expect(201);
    expect(setup.body.secret).toMatch(/^[A-Z2-7]{32}$/u);
    const setupAudit = await prisma.auditLog.findFirst({
      where: { actorId: user.id, action: 'ADMIN_MFA_SETUP', entityType: 'AdminMfa', entityId: user.id },
    });
    expect(setupAudit?.after).toMatchObject({ setupStarted: true });
    expect(JSON.stringify(setupAudit)).not.toMatch(/secret|ciphertext|otpauth/i);

    await http().post('/api/v1/admin/auth/mfa/enable')
      .set('Authorization', auth)
      .send({ code: '000000' })
      .expect(401);

    const period = Math.floor(Date.now() / 1000 / 30) * 30;
    const code = totpAt(setup.body.secret, period);
    const enabled = await http().post('/api/v1/admin/auth/mfa/enable')
      .set('Authorization', auth)
      .send({ code })
      .expect(200);
    expect(enabled.body.enabled).toBe(true);
    expect(enabled.body.backupCodes).toHaveLength(10);
    // The exact TOTP step accepted during enrollment cannot authenticate again.
    await http().post('/api/v1/admin/auth/mfa/verify')
      .set('Authorization', auth)
      .send({ code })
      .expect(401);
    await http().get('/api/v1/admin/users').set('Authorization', auth).expect(200);
    await http().get('/api/v1/admin/verifications').set('Authorization', auth).expect(200);
    await http().get('/api/v1/admin/products').set('Authorization', auth).expect(200);
    // ...and still must not exist after MFA verification.
    await http().get('/api/v1/auth/admin-test').set('Authorization', auth).expect(404);
    const dashboard = await http().get('/api/v1/admin/dashboard')
      .set('Authorization', auth).expect(200);
    expect(dashboard.body.customers.total).toBeTypeOf('number');
    expect(dashboard.body.sellers.verified).toBeTypeOf('number');
    expect(dashboard.body.products.available).toBeTypeOf('number');
    expect(dashboard.body.orders).toBeNull();
    await http().get('/api/v1/admin/dashboard?from=2026-12-20&to=2026-12-01')
      .set('Authorization', auth).expect(400);


    const customer = await prisma.user.create({
      data: {
        name: 'Customer Investigation E2E',
        email: customerEmail,
        phone: `+88018${randomInt(10_000_000, 99_999_999)}`,
        passwordHash: await hash(password),
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        roles: { create: { role: 'CUSTOMER' } },
      },
    });
    await prisma.userSession.create({
      data: {
        userId: customer.id,
        refreshTokenHash: `customer-refresh-${randomInt(1_000_000, 9_999_999)}`,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    const search = await http().get('/api/v1/admin/users')
      .query({ q: customerEmail, role: 'CUSTOMER', page: 1, pageSize: 10 })
      .set('Authorization', auth).expect(200);
    expect(search.body.items.some((item: { id: string }) => item.id === customer.id)).toBe(true);

    const detail = await http().get(`/api/v1/admin/customers/${customer.id}`)
      .set('Authorization', auth).expect(200);
    expect(detail.body.email).toBe('a' + '*'.repeat(3) + '@example.test');
    expect(detail.body.verification.emailVerified).toBe(true);
    expect(detail.body.sessionActivity).toMatchObject({ total: 1, active: 1 });
    expect(JSON.stringify(detail.body)).not.toMatch(/passwordHash|refreshTokenHash|mfaSecret|recoveryCode/i);

    const activity = await http().get(`/api/v1/admin/customers/${customer.id}/activity`)
      .query({ page: 1, pageSize: 10 }).set('Authorization', auth).expect(200);
    expect(activity.body.items.some((item: { action: string }) => item.action === 'ADMIN_CUSTOMER_VIEW')).toBe(true);
    await http().get(`/api/v1/admin/customers/${customer.id}/activity?page=0`)
      .set('Authorization', auth).expect(400);

    await http().patch(`/api/v1/admin/users/${customer.id}/status`)
      .set('Authorization', auth).send({ status: 'SUSPENDED', reason: 'E2E security review' }).expect(200);
    const revokedSession = await prisma.userSession.findFirst({ where: { userId: customer.id } });
    expect(revokedSession.revokedAt).toBeInstanceOf(Date);

    await prisma.userSession.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { adminMfaVerifiedAt: new Date(Date.now() - 31 * 60 * 1000) },
    });
    await http().get('/api/v1/admin/users').set('Authorization', auth).expect(401);

    const recovery = enabled.body.backupCodes[0] as string;
    await http().post('/api/v1/admin/auth/mfa/verify')
      .set('Authorization', auth)
      .send({ code: recovery })
      .expect(200);
    await http().get('/api/v1/admin/users').set('Authorization', auth).expect(200);

    await prisma.userSession.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { adminMfaVerifiedAt: new Date(Date.now() - 31 * 60 * 1000) },
    });
    await http().post('/api/v1/admin/auth/mfa/verify')
      .set('Authorization', auth)
      .send({ code: recovery })
      .expect(401);

    // A second login creates a distinct, unverified server-side session.
    const secondLogin = await http().post('/api/v1/admin/auth/login')
      .send({ identifier: email, password }).expect(200);
    const secondAuth = `Bearer ${secondLogin.body.accessToken}`;
    const secondSessionId = JSON.parse(
      Buffer.from(secondLogin.body.accessToken.split('.')[1], 'base64url').toString('utf8'),
    ).sid as string;
    await http().get('/api/v1/admin/users').set('Authorization', secondAuth).expect(401);
    await http().post('/api/v1/admin/auth/mfa/verify')
      .set('Authorization', secondAuth)
      .send({ code: enabled.body.backupCodes[1] })
      .expect(200);
    await http().get('/api/v1/admin/users').set('Authorization', secondAuth).expect(200);

    // AuthGuard must reject both expired and explicitly revoked sessions.
    await prisma.userSession.update({
      where: { id: secondSessionId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await http().get('/api/v1/admin/users').set('Authorization', secondAuth).expect(401);

    const thirdLogin = await http().post('/api/v1/admin/auth/login')
      .send({ identifier: email, password }).expect(200);
    const thirdAuth = `Bearer ${thirdLogin.body.accessToken}`;
    const thirdSessionId = JSON.parse(
      Buffer.from(thirdLogin.body.accessToken.split('.')[1], 'base64url').toString('utf8'),
    ).sid as string;
    await prisma.userSession.update({
      where: { id: thirdSessionId },
      data: { revokedAt: new Date() },
    });
    await http().get('/api/v1/admin/users').set('Authorization', thirdAuth).expect(401);

    const throttledLogin = await http().post('/api/v1/admin/auth/login')
      .send({ identifier: email, password }).expect(200);
    const throttledAuth = `Bearer ${throttledLogin.body.accessToken}`;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await http().post('/api/v1/admin/auth/mfa/verify')
        .set('Authorization', throttledAuth)
        .send({ code: '000000' })
        .expect(401);
    }
    await http().post('/api/v1/admin/auth/mfa/verify')
      .set('Authorization', throttledAuth)
      .send({ code: '000000' })
      .expect(429);
  });
});
