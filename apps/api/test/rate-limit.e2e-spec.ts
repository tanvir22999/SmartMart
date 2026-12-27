import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { createHmac, randomInt } from 'node:crypto';
import request from 'supertest';
import { vi } from 'vitest';

// Runs only against a disposable PostGIS-enabled database, never against DATABASE_URL.
const testDatabase = process.env.TEST_DATABASE_URL;
const ATTEMPT_SECRET = 'e2e-rl-attempt-secret-12345678901234';

function hashAttemptKey(scope: 'ACCOUNT' | 'IP' | 'RATE_LIMIT', value: string): string {
  return createHmac('sha256', ATTEMPT_SECRET).update(`${scope}:${value}`).digest('hex');
}

describe.skipIf(!testDatabase)('TC-NFR-SEC-04 Rate limiting and SRS §12.10 (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  let appFactory: () => Promise<INestApplication>;
  const tag = `rl-${Date.now()}-${randomInt(1000, 9999)}`;
  const password = 'RateLimit-Pass-123!';
  const userIds: string[] = [];
  const trackedKeyHashes: string[] = [];
  const originalEnv: Record<string, string | undefined> = {};
  let nextIpOctet = 10;

  const uniqueIp = () => {
    nextIpOctet += 1;
    const a = 198;
    const b = 51;
    const c = 100 + Math.floor(nextIpOctet / 250);
    const d = (nextIpOctet % 250) + 1;
    return `${a}.${b}.${c}.${d}`;
  };

  const trackKey = (scope: 'ACCOUNT' | 'IP' | 'RATE_LIMIT', value: string) => {
    trackedKeyHashes.push(hashAttemptKey(scope, value));
  };

  const http = (target: INestApplication = app) => request(target.getHttpServer());

  const setEnv = (key: string, value: string | undefined) => {
    if (!(key in originalEnv)) originalEnv[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  };

  beforeAll(async () => {
    setEnv('DATABASE_URL', testDatabase);
    setEnv('JWT_ACCESS_SECRET', 'e2e-rl-access-secret-1234567890');
    setEnv('JWT_REFRESH_SECRET', 'e2e-rl-refresh-secret-1234567890');
    setEnv('LOGIN_ATTEMPT_SECRET', ATTEMPT_SECRET);
    setEnv('WEB_ORIGIN', 'http://localhost:3000');
    setEnv('RATE_LIMIT_ENABLED', '1');
    setEnv('TRUST_PROXY', '1');

    const { AppModule } = await import('../src/app.module.js');
    const { configureApp } = await import('../src/configure-app.js');
    const { PrismaService } = await import('../src/prisma/prisma.service.js');
    const { EmailOtpService } = await import('../src/auth/email-otp.service.js');

    appFactory = async () => {
      const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(EmailOtpService)
        .useValue({
          sendOtpEmail: async () => true,
          sendPasswordResetEmail: async () => true,
          sendPasswordChangedNotice: async () => true,
        })
        .compile();

      const instance = moduleRef.createNestApplication();
      configureApp(instance);
      await instance.init();
      return instance;
    };

    app = await appFactory();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    try {
      // Strictly scoped cleanup: never truncate or globally wipe LoginAttempt or User tables.
      if (prisma && trackedKeyHashes.length > 0) {
        await prisma.loginAttempt.deleteMany({
          where: { keyHash: { in: trackedKeyHashes } },
        });
      }
      if (prisma && userIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
      }
    } finally {
      await app?.close();
      for (const [k, v] of Object.entries(originalEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });

  const makeUser = async (label: string, extra: Record<string, unknown> = {}) => {
    const email = `${tag}-${label}@example.test`;
    const phone = `+88018${randomInt(10_000_000, 99_999_999)}`;
    const user = await prisma.user.create({
      data: {
        name: `RL ${label}`,
        email,
        phone,
        passwordHash: await hash(password),
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        ...extra,
      },
    });
    userIds.push(user.id);
    return { id: user.id as string, email, phone };
  };

  it('keeps wrong password 401, account lock 423 ACCOUNT_LOCKED with Retry-After', async () => {
    const u = await makeUser('lock');
    trackKey('ACCOUNT', u.email);
    for (let i = 0; i < 5; i += 1) {
      const ip = uniqueIp();
      trackKey('IP', ip);
      await http()
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ identifier: u.email, password: 'Wrong-Password-999' })
        .expect(401);
    }
    const checkIp = uniqueIp();
    trackKey('IP', checkIp);
    const locked = await http()
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', checkIp)
      .send({ identifier: u.email, password })
      .expect(423);
    expect(locked.body.code).toBe('ACCOUNT_LOCKED');
    expect(Number(locked.headers['retry-after'])).toBeGreaterThanOrEqual(1);
  });

  it('returns 202 on forgot password and 429 RATE_LIMITED after 5 per 15 min without enumeration', async () => {
    const ghost = `${tag}-ghost@example.test`;
    trackKey('RATE_LIMIT', `PWD_FORGOT_ACCT:${ghost}`);
    for (let i = 0; i < 5; i += 1) {
      const ip = uniqueIp();
      trackKey('RATE_LIMIT', `PWD_FORGOT_IP:${ip}`);
      await http()
        .post('/api/v1/auth/password/forgot')
        .set('X-Forwarded-For', ip)
        .send({ identifier: ghost })
        .expect(202);
    }
    const ip6 = uniqueIp();
    trackKey('RATE_LIMIT', `PWD_FORGOT_IP:${ip6}`);
    const limited = await http()
      .post('/api/v1/auth/password/forgot')
      .set('X-Forwarded-For', ip6)
      .send({ identifier: ghost })
      .expect(429);
    expect(limited.body.code).toBe('RATE_LIMITED');
    expect(Number(limited.headers['retry-after'])).toBeGreaterThanOrEqual(1);
  });

  it('enforces atomic counter correctness under 10 concurrent forgot-password requests', async () => {
    const target = `${tag}-concurrent@example.test`;
    const ip = uniqueIp();
    trackKey('RATE_LIMIT', `PWD_FORGOT_IP:${ip}`);
    trackKey('RATE_LIMIT', `PWD_FORGOT_ACCT:${target}`);

    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        http()
          .post('/api/v1/auth/password/forgot')
          .set('X-Forwarded-For', ip)
          .send({ identifier: target }),
      ),
    );
    expect(results.filter((r) => r.status === 202)).toHaveLength(5);
    const limited = results.filter((r) => r.status === 429);
    expect(limited).toHaveLength(5);
    for (const res of limited) {
      expect(res.body.code).toBe('RATE_LIMITED');
      expect(Number(res.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    }
  });

  it('shares rate-limit counters across two independent API instances using the same DB', async () => {
    const app2 = await appFactory();
    try {
      const target = `${tag}-multi-instance@example.test`;
      trackKey('RATE_LIMIT', `PWD_FORGOT_ACCT:${target}`);

      for (let i = 0; i < 3; i += 1) {
        const ip = uniqueIp();
        trackKey('RATE_LIMIT', `PWD_FORGOT_IP:${ip}`);
        await http(app)
          .post('/api/v1/auth/password/forgot')
          .set('X-Forwarded-For', ip)
          .send({ identifier: target })
          .expect(202);
      }
      for (let i = 0; i < 2; i += 1) {
        const ip = uniqueIp();
        trackKey('RATE_LIMIT', `PWD_FORGOT_IP:${ip}`);
        await http(app2)
          .post('/api/v1/auth/password/forgot')
          .set('X-Forwarded-For', ip)
          .send({ identifier: target })
          .expect(202);
      }

      const ip6 = uniqueIp();
      trackKey('RATE_LIMIT', `PWD_FORGOT_IP:${ip6}`);
      const limited = await http(app)
        .post('/api/v1/auth/password/forgot')
        .set('X-Forwarded-For', ip6)
        .send({ identifier: target })
        .expect(429);
      expect(limited.body.code).toBe('RATE_LIMITED');
      expect(Number(limited.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    } finally {
      await app2.close();
    }
  });

  it('isolates revoked-session tokens from the former user PROTECTED_GET bucket', async () => {
    const u = await makeUser('revoked-bucket');
    const loginIp = uniqueIp();
    trackKey('ACCOUNT', u.email);
    trackKey('IP', loginIp);
    const loginRes = await http()
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', loginIp)
      .send({ identifier: u.email, password })
      .expect(200);
    const token = loginRes.body.accessToken as string;

    await prisma.userSession.updateMany({
      where: { userId: u.id },
      data: { revokedAt: new Date() },
    });

    const probeIp = uniqueIp();
    trackKey('RATE_LIMIT', `PROTECTED_GET_IP:${probeIp}`);
    await http()
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Forwarded-For', probeIp)
      .expect(401);

    const userBucket = await prisma.loginAttempt.findUnique({
      where: { keyHash: hashAttemptKey('RATE_LIMIT', `PROTECTED_GET_USER:${u.id}`) },
    });
    expect(userBucket).toBeNull();

    const ipBucket = await prisma.loginAttempt.findUnique({
      where: { keyHash: hashAttemptKey('RATE_LIMIT', `PROTECTED_GET_IP:${probeIp}`) },
    });
    expect(ipBucket === null || ipBucket.failedAttempts >= 1).toBe(true);
  });

  it('fails closed with 503 RATE_LIMIT_UNAVAILABLE when counter persistence fails', async () => {
    const spy = vi.spyOn(prisma, '$queryRaw').mockRejectedValueOnce(new Error('db unavailable'));
    try {
      const ip = uniqueIp();
      const res = await http()
        .get('/api/v1/categories?lang=bn')
        .set('X-Forwarded-For', ip)
        .expect(503);
      expect(res.body.code).toBe('RATE_LIMIT_UNAVAILABLE');
    } finally {
      spy.mockRestore();
    }
  });

  it('enforces the 120/min/IP PUBLIC_READ boundary with Retry-After on the 121st request', async () => {
    const ip = uniqueIp();
    trackKey('RATE_LIMIT', `PUBLIC_READ:${ip}`);

    for (let i = 0; i < 120; i += 1) {
      await http()
        .get('/api/v1/categories?lang=bn')
        .set('X-Forwarded-For', ip)
        .expect(200);
    }

    const limited = await http()
      .get('/api/v1/categories?lang=bn')
      .set('X-Forwarded-For', ip)
      .expect(429);
    expect(limited.body.code).toBe('RATE_LIMITED');
    const retryAfter = Number(limited.headers['retry-after']);
    expect(retryAfter).toBeGreaterThanOrEqual(1);
    expect(retryAfter).toBeLessThanOrEqual(60);
  });

  it('shares the 5/hour SMS OTP limit across PHONE and PHONE_CHANGE for the same normalized phone', async () => {
    const u = await makeUser('sms-cap', { phoneVerifiedAt: null });
    const now = new Date();
    // Seed 5 recent PHONE sends (simulating registration + resends) scoped to this test user.
    await prisma.verificationCode.createMany({
      data: Array.from({ length: 5 }, (_, i) => ({
        userId: u.id,
        purpose: 'PHONE',
        target: u.phone,
        codeHash: `dummy-hash-${i}`,
        expiresAt: new Date(now.getTime() + 5 * 60_000),
        createdAt: new Date(now.getTime() - (i + 2) * 60_000),
      })),
    });
    await prisma.user.update({
      where: { id: u.id },
      data: { pendingPhone: u.phone },
    });

    const res = await http()
      .post('/api/v1/auth/resend-otp')
      .send({ purpose: 'PHONE_CHANGE', target: `0${u.phone.slice(4)}` })
      .expect(429);
    expect(res.body.code).toBe('RATE_LIMITED');
    expect(Number(res.headers['retry-after'])).toBeGreaterThanOrEqual(1);
  });

  it('exempts OPTIONS preflight and health checks from rate limiting', async () => {
    await http().get('/api/v1/health/database').expect(200);
    await http()
      .options('/api/v1/categories')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'GET')
      .expect((r) => {
        if (r.status >= 400) throw new Error(`Expected OPTIONS bypass, got ${r.status}`);
      });
  });

  it('classifies POST /compare as a public read (not a write) and avoids 429 within PUBLIC_READ', async () => {
    const ip = uniqueIp();
    trackKey('RATE_LIMIT', `PUBLIC_READ:${ip}`);
    const results = [];
    for (let i = 0; i < 3; i += 1) {
      results.push(
        await http()
          .post('/api/v1/compare')
          .set('X-Forwarded-For', ip)
          .send({ listingIds: [] }),
      );
    }
    expect(results.every((r) => r.status !== 429)).toBe(true);
  });
});
