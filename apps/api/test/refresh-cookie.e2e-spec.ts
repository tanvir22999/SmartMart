import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import request from 'supertest';
import { REFRESH_COOKIE } from '../src/auth/refresh-cookie.js';

function normalizeSetCookie(headerValue: string | string[] | undefined): string[] {
  if (!headerValue) return [];
  return Array.isArray(headerValue) ? headerValue : [headerValue];
}

function findRefreshSetCookie(headerValue: string | string[] | undefined): string | undefined {
  return normalizeSetCookie(headerValue).find((entry) =>
    entry.trimStart().startsWith(`${REFRESH_COOKIE}=`),
  );
}

// Runs only against a throwaway database, never against DATABASE_URL.
const testDatabase = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabase)('Refresh cookie (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  const email = `e2e-c-${Date.now()}@example.test`;
  const password = 'Test-Password-123';

  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabase;
    process.env.JWT_ACCESS_SECRET = 'e2e-access-secret-only';
    process.env.JWT_REFRESH_SECRET = 'e2e-refresh-secret-only';
    process.env.LOGIN_ATTEMPT_SECRET = 'e2e-login-attempt-secret-1234567890';
    process.env.WEB_ORIGIN = 'http://localhost:3000';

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

    await prisma.user.create({
      data: {
        name: 'Cookie User',
        email,
        phone: `+88019${randomInt(10_000_000, 99_999_999)}`,
        passwordHash: await hash(password),
        status: 'ACTIVE',
      },
    });
  });

  afterAll(async () => {
    await prisma?.user.deleteMany({ where: { email } });
    await app?.close();
  });

  it('rotates and clears an HttpOnly cookie', async () => {
    const http = () => request(app.getHttpServer());
    const login = await http()
      .post('/api/v1/auth/login')
      .send({ identifier: email, password })
      .expect(200);
    expect(login.body.refreshToken).toBeUndefined();
    expect(login.body.accessToken).toBeDefined();
    expect(login.headers['x-content-type-options']).toBe('nosniff');
    expect(login.headers['x-frame-options']).toBe('DENY');
    const cookie = findRefreshSetCookie(login.headers['set-cookie']);
    expect(cookie).toBeDefined();
    expect(cookie).toContain(`${REFRESH_COOKIE}=`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/api/v1/auth');

    const first = cookie!.split(';')[0];
    await http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', first)
      .set('Origin', 'https://attacker.example')
      .send({})
      .expect(403);

    const refreshed = await http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', first).set('Origin', 'http://localhost:3000')
      .send({})
      .expect(200);
    expect(refreshed.body.refreshToken).toBeUndefined();
    expect(refreshed.body.accessToken).toBeDefined();
    const rotatedCookie = findRefreshSetCookie(refreshed.headers['set-cookie']);
    expect(rotatedCookie).toBeDefined();
    const second = rotatedCookie!.split(';')[0];
    expect(second).not.toBe(first);
    await http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', first).set('Origin', 'http://localhost:3000')
      .send({})
      .expect(401);

    // Reusing the old token must revoke the current token in the same session.
    await http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', second).set('Origin', 'http://localhost:3000')
      .send({})
      .expect(401);

    const logoutRes = await http()
      .post('/api/v1/auth/logout')
      .set('Cookie', second).set('Origin', 'http://localhost:3000')
      .send({})
      .expect(200);
    const clearedCookie = findRefreshSetCookie(logoutRes.headers['set-cookie']);
    expect(clearedCookie).toBeDefined();
    expect(clearedCookie).toMatch(new RegExp(`^${REFRESH_COOKIE}=(;|$)`));
    expect(clearedCookie).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0/i);
    await http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', second).set('Origin', 'http://localhost:3000')
      .send({})
      .expect(401);
    await http().post('/api/v1/auth/refresh').send({}).expect(401);
  });
});
