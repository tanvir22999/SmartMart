import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import request from 'supertest';
import { REFRESH_COOKIE } from '../src/auth/refresh-cookie.js';

const testDatabase = process.env.TEST_DATABASE_URL;

const cookiePathMatches = (cookiePath: string, requestPath: string) =>
  requestPath === cookiePath ||
  (requestPath.startsWith(cookiePath) &&
    (cookiePath.endsWith('/') || requestPath[cookiePath.length] === '/'));

const pathOf = (setCookie: string) =>
  /;\s*Path=([^;]+)/i.exec(setCookie)?.[1] ?? '/';

const toCookieList = (header: string | string[] | undefined): string[] => {
  if (Array.isArray(header)) return header;
  if (typeof header === 'string' && header.length > 0) return [header];
  return [];
};

describe.skipIf(!testDatabase)('Refresh cookie (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  const email = 'e2e-c-' + Date.now() + '@example.test';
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
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.user.create({
      data: {
        name: 'Cookie User',
        email,
        phone: '+88019' + String(randomInt(10_000_000, 99_999_999)),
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

    const loginCookies = toCookieList(login.headers['set-cookie']);
    const cookie = loginCookies.find((c) => c.startsWith(REFRESH_COOKIE + '=')) ?? loginCookies[0];
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toMatch(/;\s*Path=\/(;|$)/);

    const loginCookiePath = pathOf(cookie);
    for (const browserPath of ['/api/v1/auth/refresh', '/api/v1/auth/logout']) {
      expect(cookiePathMatches(loginCookiePath, browserPath)).toBe(true);
    }

    const first = cookie.split(';')[0];
    await http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', first)
      .set('Origin', 'https://attacker.example')
      .send({})
      .expect(403);

    const refreshed = await http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', first)
      .set('Origin', 'http://localhost:3000')
      .send({ refreshToken: 'x'.repeat(64) })
      .expect(200);
    expect(refreshed.body.refreshToken).toBeUndefined();
    expect(refreshed.body.accessToken).toBeDefined();
    const second = toCookieList(refreshed.headers['set-cookie'])[0].split(';')[0];
    expect(second).not.toBe(first);

    await http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', first)
      .set('Origin', 'http://localhost:3000')
      .send({})
      .expect(401);

    await http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', second)
      .set('Origin', 'http://localhost:3000')
      .send({})
      .expect(401);

    const logoutLogin = await http()
      .post('/api/v1/auth/login')
      .send({ identifier: email, password })
      .expect(200);
    const logoutCookie = toCookieList(logoutLogin.headers['set-cookie'])[0].split(';')[0];
    const loggedOut = await http()
      .post('/api/v1/auth/logout')
      .set('Cookie', logoutCookie)
      .set('Origin', 'http://localhost:3000')
      .send({ refreshToken: 'x'.repeat(64) })
      .expect(200);

    const logoutCookies = toCookieList(loggedOut.headers['set-cookie']);
    const cleared = logoutCookies.find((c) => c.startsWith(REFRESH_COOKIE + '=')) ?? logoutCookies[0];
    expect(pathOf(cleared)).toBe(loginCookiePath);
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/);

    await http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', logoutCookie)
      .set('Origin', 'http://localhost:3000')
      .send({})
      .expect(401);

    const invalidCookie = await http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', REFRESH_COOKIE + '=invalid')
      .set('Origin', 'http://localhost:3000')
      .send({})
      .expect(401);
    expect(String(invalidCookie.headers['set-cookie'])).toContain(REFRESH_COOKIE + '=;');
    await http().post('/api/v1/auth/refresh').send({}).expect(401);
  });
});