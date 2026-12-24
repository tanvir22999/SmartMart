import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import request from 'supertest';
import { REFRESH_COOKIE } from '../src/auth/refresh-cookie.js';

// Runs only against a throwaway database, never against DATABASE_URL.
const testDatabase = process.env.TEST_DATABASE_URL;

// RFC 6265 section 5.1.4 path-match, as a browser applies it before sending a cookie.
const cookiePathMatches = (cookiePath: string, requestPath: string) =>
  requestPath === cookiePath ||
  (requestPath.startsWith(cookiePath) && (cookiePath.endsWith('/') || requestPath[cookiePath.length] === '/'));
const pathOf = (setCookie: string) => /;\s*Path=([^;]+)/i.exec(setCookie)?.[1] ?? '/';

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
    const cookie = login.headers['set-cookie'][0];
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toMatch(/;\s*Path=\/(;|$)/);
    // The browser reaches these endpoints through the Next.js proxy under /api/v1.
    for (const browserPath of ['/api/v1/auth/refresh', '/api/v1/auth/logout']) {
      expect(cookiePathMatches(pathOf(cookie), browserPath)).toBe(true);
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
      .set('Cookie', first).set('Origin', 'http://localhost:3000')
      .send({ refreshToken: 'x'.repeat(64) })
      .expect(200);
    expect(refreshed.body.refreshToken).toBeUndefined();
    expect(refreshed.body.accessToken).toBeDefined();
    const second = refreshed.headers['set-cookie'][0].split(';')[0];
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

    const logoutLogin = await http()
      .post('/api/v1/auth/login')
      .send({ identifier: email, password })
      .expect(200);
    const logoutCookie = logoutLogin.headers['set-cookie'][0].split(';')[0];
    const loggedOut = await http()
      .post('/api/v1/auth/logout')
      .set('Cookie', logoutCookie).set('Origin', 'http://localhost:3000')
      .send({ refreshToken: 'x'.repeat(64) })
      .expect(200);
    // The clearing Set-Cookie must use the same path as the cookie it removes.
    const cleared = loggedOut.headers['set-cookie'][0];
    expect(pathOf(cleared)).toBe(pathOf(cookie));
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/);
    await http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', logoutCookie).set('Origin', 'http://localhost:3000')
      .send({})
      .expect(401);

    const invalidCookie = await http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE}=invalid`)
      .set('Origin', 'http://localhost:3000')
      .send({})
      .expect(401);
    expect(String(invalidCookie.headers['set-cookie'])).toContain(`${REFRESH_COOKIE}=;`);
    await http().post('/api/v1/auth/refresh').send({}).expect(401);
  });
});
