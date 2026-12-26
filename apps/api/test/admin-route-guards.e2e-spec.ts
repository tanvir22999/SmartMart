import { Test } from '@nestjs/testing';
import { RequestMethod, type INestApplication } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { totpAt } from '../src/admin/admin-totp.js';
import { AdminMfaGuard } from '../src/admin/admin-mfa.guard.js';
import { ROLES_KEY } from '../src/auth/decorators/roles.decorator.js';

// Runs only against the disposable CI database.
const testDatabase = process.env.TEST_DATABASE_URL;

/** The only administrator routes allowed to work before the session has passed MFA. */
const BOOTSTRAP = new Set([
  'POST /admin/auth/login',
  'GET /admin/auth/mfa/status',
  'POST /admin/auth/mfa/setup',
  'POST /admin/auth/mfa/enable',
  'POST /admin/auth/mfa/verify',
]);

const METHOD_NAME: Record<number, string> = {
  [RequestMethod.GET]: 'GET',
  [RequestMethod.POST]: 'POST',
  [RequestMethod.PUT]: 'PUT',
  [RequestMethod.PATCH]: 'PATCH',
  [RequestMethod.DELETE]: 'DELETE',
};
const SAMPLE_ID = '00000000-0000-4000-8000-000000000001';

interface RouteInfo {
  key: string;
  method: string;
  path: string;
  controller: string;
  guards: unknown[];
  roles: string[];
}

const joinPath = (...parts: string[]) =>
  '/' + parts.flatMap((part) => part.split('/')).filter(Boolean).join('/');

/** Reads every route of every registered controller from Nest's own decorator metadata. */
function collectRoutes(app: INestApplication): RouteInfo[] {
  const routes: RouteInfo[] = [];
  const seen = new Set<unknown>();
  for (const moduleRef of app.get(ModulesContainer).values()) {
    for (const wrapper of moduleRef.controllers.values()) {
      const controller = wrapper.metatype as (new (...args: never[]) => object) | null;
      if (!controller || seen.has(controller)) continue;
      seen.add(controller);
      const base = Reflect.getMetadata(PATH_METADATA, controller) as string | string[] | undefined;
      const basePath = Array.isArray(base) ? (base[0] ?? '') : (base ?? '');
      const classGuards = (Reflect.getMetadata(GUARDS_METADATA, controller) as unknown[] | undefined) ?? [];
      const classRoles = (Reflect.getMetadata(ROLES_KEY, controller) as string[] | undefined) ?? [];
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        const handler = (controller.prototype as Record<string, unknown>)[name];
        if (typeof handler !== 'function' || name === 'constructor') continue;
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as number | undefined;
        if (method === undefined) continue;
        const sub = Reflect.getMetadata(PATH_METADATA, handler) as string | string[] | undefined;
        const subPath = Array.isArray(sub) ? (sub[0] ?? '') : (sub ?? '');
        const path = joinPath(basePath, subPath);
        const methodGuards = (Reflect.getMetadata(GUARDS_METADATA, handler) as unknown[] | undefined) ?? [];
        const methodRoles = (Reflect.getMetadata(ROLES_KEY, handler) as string[] | undefined) ?? [];
        routes.push({
          key: `${METHOD_NAME[method]} ${path}`,
          method: METHOD_NAME[method]!,
          path,
          controller: controller.name,
          guards: [...classGuards, ...methodGuards],
          roles: [...classRoles, ...methodRoles],
        });
      }
    }
  }
  return routes;
}

const isAdminRoute = (route: RouteInfo) => route.path === '/admin' || route.path.startsWith('/admin/') || route.roles.includes('ADMIN');
const needsMfa = (route: RouteInfo) => isAdminRoute(route) && !BOOTSTRAP.has(route.key);
const concretePath = (path: string) => `/api/v1${path.replace(/:[A-Za-z]+/g, SAMPLE_ID)}`;

describe.skipIf(!testDatabase)('Administrator route guard regression (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  let storageDir: string;
  let routes: RouteInfo[];
  const email = `admin-guards-${randomInt(1_000_000, 9_999_999)}-${Date.now()}@example.test`;
  const customerEmail = `admin-guards-customer-${randomInt(1_000_000, 9_999_999)}-${Date.now()}@example.test`;
  const password = 'Test-Password-123';

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), 'smartmart-admin-guards-e2e-'));
    process.env.STORAGE_DIR = storageDir;
    process.env.DATABASE_URL = testDatabase;
    process.env.JWT_ACCESS_SECRET = 'e2e-admin-guards-access-secret-only';
    process.env.JWT_REFRESH_SECRET = 'e2e-admin-guards-refresh-secret-only';
    process.env.LOGIN_ATTEMPT_SECRET = 'e2e-admin-guards-attempt-secret-1234567890';
    process.env.ADMIN_MFA_ENCRYPTION_KEY = 'b'.repeat(64);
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
    routes = collectRoutes(app);
  });

  afterAll(async () => {
    await prisma?.user.deleteMany({ where: { email: { in: [email, customerEmail] } } });
    await app?.close();
    if (storageDir) await rm(storageDir, { recursive: true, force: true });
  });

  it('discovers the expected administrator surface (guards the test itself)', () => {
    const keys = routes.map((route) => route.key);
    for (const key of BOOTSTRAP) expect(keys, key).toContain(key);
    for (const key of [
      'GET /admin/dashboard', 'GET /admin/users', 'GET /admin/audit-logs',
      'GET /admin/customers/:customerId', 'GET /admin/customers/:customerId/activity',
      'PATCH /admin/users/:userId/status',
      'POST /admin/brands', 'POST /admin/categories', 'PATCH /admin/categories/:id',
      'DELETE /admin/categories/:id', 'PUT /admin/categories/:id/attributes',
      'GET /admin/products', 'POST /admin/products/:id/decision',
      'GET /admin/verifications', 'GET /admin/verifications/:id',
      'GET /admin/verifications/:id/documents/:documentId/link', 'POST /admin/verifications/:id/decision',
    ]) expect(keys, key).toContain(key);
    expect(routes.filter(needsMfa).length).toBeGreaterThanOrEqual(17);
  });

  it('declares AdminMfaGuard on every administrator data route and on nothing it should not', () => {
    const missing = routes.filter(needsMfa).filter((route) => !route.guards.includes(AdminMfaGuard)).map((route) => route.key);
    expect(missing).toEqual([]);
    // Bootstrap routes must stay reachable before MFA, so they must not carry the MFA guard.
    const gated = routes.filter((route) => BOOTSTRAP.has(route.key) && route.guards.includes(AdminMfaGuard)).map((route) => route.key);
    expect(gated).toEqual([]);
  });

  it('has no role-only ADMIN route anywhere in the application outside the bootstrap set', () => {
    const roleOnly = routes
      .filter((route) => route.roles.includes('ADMIN') && !BOOTSTRAP.has(route.key) && !route.guards.includes(AdminMfaGuard))
      .map((route) => route.key);
    expect(roleOnly).toEqual([]);
  });

  it('answers every administrator route with 401 for an ADMIN session that has not passed MFA, and for anonymous callers', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Admin Guard E2E', email, phone: `+88019${randomInt(10_000_000, 99_999_999)}`,
        passwordHash: await hash(password), status: 'ACTIVE',
        emailVerifiedAt: new Date(), phoneVerifiedAt: new Date(),
        roles: { create: { role: 'ADMIN' } },
      },
    });
    expect(user.id).toBeTruthy();
    const login = await request(app.getHttpServer()).post('/api/v1/admin/auth/login').send({ identifier: email, password }).expect(200);
    const auth = `Bearer ${login.body.accessToken}`;
    const call = (route: RouteInfo, token?: string) => {
      const agent = request(app.getHttpServer());
      const verb = route.method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
      let req = agent[verb](concretePath(route.path));
      if (token) req = req.set('Authorization', token);
      return ['get', 'delete'].includes(verb) ? req : req.send({});
    };

    const checked: string[] = [];
    for (const route of routes.filter(needsMfa)) {
      const withoutMfa = await call(route, auth);
      expect(withoutMfa.status, `${route.key} with an ADMIN session that has not passed MFA`).toBe(401);
      const anonymous = await call(route);
      expect(anonymous.status, `${route.key} anonymous`).toBe(401);
      checked.push(route.key);
    }
    expect(checked.length).toBeGreaterThanOrEqual(17);

    // The removed role-only probe stays removed.
    await request(app.getHttpServer()).get('/api/v1/auth/admin-test').set('Authorization', auth).expect(404);

    // Bootstrap endpoints stay usable for the same session.
    const http = () => request(app.getHttpServer());
    const status = await http().get('/api/v1/admin/auth/mfa/status').set('Authorization', auth).expect(200);
    expect(status.body.enabled).toBe(false);
    await http().post('/api/v1/admin/auth/mfa/setup').set('Authorization', auth).send({ password: 'wrong-password-xyz' }).expect(401);
    const setup = await http().post('/api/v1/admin/auth/mfa/setup').set('Authorization', auth).send({ password }).expect(201);
    await http().post('/api/v1/admin/auth/mfa/enable').set('Authorization', auth).send({ code: '000000' }).expect(401);

    // After MFA enrollment the same session passes the gate: no data route answers 401 any more.
    const period = Math.floor(Date.now() / 1000 / 30) * 30;
    await http().post('/api/v1/admin/auth/mfa/enable').set('Authorization', auth).send({ code: totpAt(setup.body.secret, period) }).expect(200);
    for (const route of routes.filter(needsMfa)) {
      const afterMfa = await call(route, auth);
      expect(afterMfa.status, `${route.key} after MFA`).not.toBe(401);
      expect(afterMfa.status, `${route.key} after MFA must not fail with a server error`).toBeLessThan(500);
    }
    await http().get('/api/v1/auth/admin-test').set('Authorization', auth).expect(404);
  });

  it('keeps administrator routes closed to non-administrators', async () => {
    await prisma.user.create({
      data: {
        name: 'Customer Guard E2E', email: customerEmail, phone: `+88018${randomInt(10_000_000, 99_999_999)}`,
        passwordHash: await hash(password), status: 'ACTIVE',
        emailVerifiedAt: new Date(), phoneVerifiedAt: new Date(),
        roles: { create: { role: 'CUSTOMER' } },
      },
    });
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ identifier: customerEmail, password }).expect(200);
    const token = `Bearer ${login.body.accessToken}`;
    for (const route of routes.filter(needsMfa)) {
      const verb = route.method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
      let req = request(app.getHttpServer())[verb](concretePath(route.path)).set('Authorization', token);
      if (!['get', 'delete'].includes(verb)) req = req.send({});
      const res = await req;
      expect([401, 403], `${route.key} as CUSTOMER`).toContain(res.status);
    }
  });
});