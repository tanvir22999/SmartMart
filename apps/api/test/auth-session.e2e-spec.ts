import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import request from 'supertest';

// Runs only against a throwaway database, never against DATABASE_URL.
const testDatabase = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabase)('Auth sessions (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  const password = 'Test-Password-123';
  const emails: string[] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabase;
    process.env.JWT_ACCESS_SECRET = 'e2e-access-secret-only';
    process.env.JWT_REFRESH_SECRET = 'e2e-refresh-secret-only';
    process.env.LOGIN_ATTEMPT_SECRET = 'e2e-login-attempt-secret-1234567890';
    process.env.JWT_ACCESS_TTL = '120';
    process.env.JWT_REFRESH_TTL = '3600';
    process.env.REFRESH_REUSE_GRACE_SECONDS = '10';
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
    await prisma?.user.deleteMany({ where: { email: { in: emails } } });
    await app?.close();
    delete process.env.JWT_ACCESS_TTL;
    delete process.env.JWT_REFRESH_TTL;
  });

  const http = () => request(app.getHttpServer());

  async function signedIn(status: 'ACTIVE' | 'PENDING_VERIFICATION' = 'ACTIVE') {
    const email = `e2e-s-${Date.now()}-${randomInt(1e6)}@example.test`;
    emails.push(email);
    const user = await prisma.user.create({
      data: {
        name: 'Session User', email, phone: `+88017${randomInt(10_000_000, 99_999_999)}`,
        passwordHash: await hash(password), status,
      },
    });
    return { id: user.id as string, email };
  }

  const login = (identifier: string, pass = password) =>
    http().post('/api/v1/auth/login').send({ identifier, password: pass });
  const cookieOf = (res: request.Response) => res.headers['set-cookie'][0].split(';')[0];
  const refresh = (cookie: string) => http().post('/api/v1/auth/refresh').set('Cookie', cookie).send({});
  const sessionOf = (userId: string) => prisma.userSession.findFirst({ where: { userId } });

  it('uses the configured lifetimes for tokens, the session and the cookie', async () => {
    const u = await signedIn();
    const res = await login(u.email).expect(200);
    const claims = JSON.parse(Buffer.from(res.body.accessToken.split('.')[1], 'base64url').toString());
    expect(claims.exp - claims.iat).toBe(120);
    const session = await sessionOf(u.id);
    const ms = session.expiresAt.getTime() - Date.now();
    expect(ms).toBeGreaterThan(3590_000);
    expect(ms).toBeLessThanOrEqual(3600_000);
    expect(res.headers['set-cookie'][0]).toContain('Max-Age=3600');
  });

  it('lets exactly one of several simultaneous refreshes win and keeps the session', async () => {
    const u = await signedIn();
    const cookie = cookieOf(await login(u.email).expect(200));
    const results = await Promise.all(Array.from({ length: 6 }, () => refresh(cookie)));
    const winners = results.filter((r) => r.status === 200);
    expect(winners).toHaveLength(1);
    expect(results.filter((r) => r.status === 401)).toHaveLength(5);
    // A harmless race must not end the user's session.
    expect((await sessionOf(u.id)).revokedAt).toBeNull();
    await refresh(cookieOf(winners[0])).expect(200);
  });

  it('rejects a just-used token without revoking the session (inside the grace period)', async () => {
    const u = await signedIn();
    const first = cookieOf(await login(u.email).expect(200));
    const second = cookieOf(await refresh(first).expect(200));
    await refresh(first).expect(401);
    expect((await sessionOf(u.id)).revokedAt).toBeNull();
    await refresh(second).expect(200);
  });

  it('revokes the whole session when an old token is replayed after the grace period', async () => {
    const u = await signedIn();
    const loginRes = await login(u.email).expect(200);
    const first = cookieOf(loginRes);
    const second = cookieOf(await refresh(first).expect(200));
    await prisma.userSession.updateMany({ where: { userId: u.id }, data: { rotatedAt: new Date(Date.now() - 60_000) } });

    await refresh(first).expect(401);
    expect((await sessionOf(u.id)).revokedAt).not.toBeNull();
    // The legitimate newest token and the access token die with the session.
    await refresh(second).expect(401);
    await http().get('/api/v1/auth/me').set('Authorization', `Bearer ${loginRes.body.accessToken}`).expect(401);
  });

  it('does not let a revoked session of one login affect another login', async () => {
    const u = await signedIn();
    const a = cookieOf(await login(u.email).expect(200));
    const b = cookieOf(await login(u.email).expect(200));
    await http().post('/api/v1/auth/logout').set('Cookie', a).send({}).expect(200);
    await refresh(a).expect(401);
    await refresh(b).expect(200);
  });

  it('logs out idempotently, including with garbage or no token', async () => {
    await http().post('/api/v1/auth/logout').set('Cookie', 'smartmart_refresh=garbage').send({}).expect(200);
    await http().post('/api/v1/auth/logout').send({}).expect(200);
  });

  it('answers a wrong password the same for pending and active accounts', async () => {
    const active = await signedIn('ACTIVE');
    const pending = await signedIn('PENDING_VERIFICATION');
    const a = await login(active.email, 'Wrong-Password-1').expect(401);
    const p = await login(pending.email, 'Wrong-Password-1').expect(401);
    expect(p.body.message).toBe(a.body.message);
    // Only the right password reveals that verification is still needed.
    const right = await login(pending.email).expect(401);
    expect(right.body.message).toMatch(/verify/i);
  });
});
