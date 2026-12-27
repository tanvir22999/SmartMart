import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import request from 'supertest';

// Runs only against a throwaway database, never against DATABASE_URL.
const testDatabase = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabase)('Password recovery and sessions (FR-CUS-003, e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  const tag = `pw-${Date.now()}`;
  const oldPassword = 'Old-Password-123';
  const newPassword = 'Brand-New-Pass-456';
  const sent: { kind: 'reset' | 'notice'; to: string; otp?: string; how?: string }[] = [];
  const userIds: string[] = [];
  const emails: string[] = [];
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabase;
    process.env.JWT_ACCESS_SECRET = 'e2e-access-secret-only';
    process.env.JWT_REFRESH_SECRET = 'e2e-refresh-secret-only';
    process.env.LOGIN_ATTEMPT_SECRET = 'e2e-login-attempt-secret-1234567890';
    process.env.WEB_ORIGIN = 'http://localhost:3000';

    const { AppModule } = await import('../src/app.module.js');
    const { configureApp } = await import('../src/configure-app.js');
    const { PrismaService } = await import('../src/prisma/prisma.service.js');
    const { EmailOtpService } = await import('../src/auth/email-otp.service.js');
    const mailbox = {
      sendOtpEmail: async () => true,
      sendPasswordResetEmail: async (p: { to: string; otp: string }) => {
        sent.push({ kind: 'reset', to: p.to, otp: p.otp });
        return true;
      },
      sendPasswordChangedNotice: async (p: { to: string; how: string }) => {
        sent.push({ kind: 'notice', to: p.to, how: p.how });
        return true;
      },
    };
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailOtpService)
      .useValue(mailbox)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma?.loginAttempt.deleteMany({ where: { scope: 'RATE_LIMIT' } });
  });

  afterAll(async () => {
    await prisma?.user.deleteMany({ where: { id: { in: userIds } } });
    await app?.close();
  });

  const makeUser = async (label: string, extra: Record<string, unknown> = {}) => {
    const email = `${tag}-${label}@example.test`;
    const user = await prisma.user.create({
      data: {
        name: `User ${label}`,
        email,
        phone: `+88019${randomInt(10_000_000, 99_999_999)}`,
        passwordHash: await hash(oldPassword),
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        ...extra,
      },
    });
    userIds.push(user.id);
    emails.push(email);
    return { id: user.id as string, email };
  };

  const login = async (email: string, password = oldPassword) => {
    const res = await http().post('/api/v1/auth/login').send({ identifier: email, password }).expect(200);
    return { access: res.body.accessToken as string, auth: `Bearer ${res.body.accessToken}`, cookie: res.headers['set-cookie'] as unknown as string[] };
  };

  const lastCode = (email: string) => {
    const mail = [...sent].reverse().find((m) => m.kind === 'reset' && m.to === email);
    if (!mail?.otp) throw new Error('no reset code was sent');
    return mail.otp;
  };

  const forgot = (identifier: string) => http().post('/api/v1/auth/password/forgot').send({ identifier });
  const reset = (identifier: string, code: string, pw = newPassword) =>
    http().post('/api/v1/auth/password/reset').send({ identifier, code, newPassword: pw });

  it('answers identically for known, unknown, unverified and phone identifiers', async () => {
    const known = await makeUser('known');
    const unverified = await makeUser('unverified', { emailVerifiedAt: null, status: 'PENDING_VERIFICATION' });
    const before = sent.length;
    const a = await forgot(known.email).expect(202);
    const b = await forgot(`${tag}-ghost@example.test`).expect(202);
    const c = await forgot(unverified.email).expect(202);
    const d = await forgot('01712345678').expect(202);
    expect(b.body).toEqual(a.body);
    expect(c.body).toEqual(a.body);
    expect(d.body).toEqual(a.body);
    expect(sent.length - before).toBe(1);
    expect(sent[sent.length - 1]).toMatchObject({ kind: 'reset', to: known.email });
    expect(await prisma.verificationCode.count({ where: { userId: unverified.id, purpose: 'PASSWORD_RESET' } })).toBe(0);
  });

  it('issues a 15-minute code, stores only a hash and applies a 60-second cooldown', async () => {
    const u = await makeUser('cooldown');
    await forgot(u.email).expect(202);
    const row = await prisma.verificationCode.findFirstOrThrow({ where: { userId: u.id, purpose: 'PASSWORD_RESET' } });
    const minutes = (row.expiresAt.getTime() - row.createdAt.getTime()) / 60000;
    expect(minutes).toBeGreaterThan(14.9);
    expect(minutes).toBeLessThanOrEqual(15.1);
    expect(row.codeHash).not.toContain(lastCode(u.email));
    const sentBefore = sent.length;
    await forgot(u.email).expect(202);
    expect(sent.length).toBe(sentBefore);
    expect(await prisma.verificationCode.count({ where: { userId: u.id, purpose: 'PASSWORD_RESET' } })).toBe(1);
  });

  it('resets the password, revokes every session, notifies, and rejects a reused code', async () => {
    const u = await makeUser('reset');
    const s1 = await login(u.email);
    await login(u.email);
    await forgot(u.email).expect(202);
    const code = lastCode(u.email);

    await reset(u.email, code).expect(204);
    expect(sent[sent.length - 1]).toMatchObject({ kind: 'notice', to: u.email, how: 'reset' });
    // Old sessions are gone; the access token of an old session stops working.
    await http().get('/api/v1/auth/me').set('Authorization', s1.auth).expect(401);
    expect(await prisma.userSession.count({ where: { userId: u.id, revokedAt: null } })).toBe(0);
    // New password works, old one does not.
    await http().post('/api/v1/auth/login').send({ identifier: u.email, password: oldPassword }).expect(401);
    await login(u.email, newPassword);
    // A used code fails.
    await reset(u.email, code, 'Another-Pass-789').expect(400);
    await http().post('/api/v1/auth/login').send({ identifier: u.email, password: 'Another-Pass-789' }).expect(401);
    expect(await prisma.auditLog.count({ where: { actorId: u.id, action: 'PASSWORD_RESET' } })).toBe(1);
  });

  it('rejects expired codes and codes for another account', async () => {
    const a = await makeUser('expiry-a');
    const b = await makeUser('expiry-b');
    await forgot(a.email).expect(202);
    await forgot(b.email).expect(202);
    const codeA = lastCode(a.email);
    await reset(b.email, codeA).expect(400);
    await prisma.verificationCode.updateMany({ where: { userId: a.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await reset(a.email, codeA).expect(410);
    await login(a.email); // password unchanged
  });

  it('locks a code after five wrong guesses even if the right one follows', async () => {
    const u = await makeUser('guesses');
    await forgot(u.email).expect(202);
    const code = lastCode(u.email);
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i += 1) await reset(u.email, wrong).expect(400);
    await reset(u.email, code).expect(429);
    await login(u.email);
  });

  it('locks a reset code after five concurrent wrong guesses', async () => {
    const u = await makeUser('concurrent-guesses');
    await forgot(u.email).expect(202);
    const code = lastCode(u.email);
    const wrong = code === '000000' ? '111111' : '000000';

    const results = await Promise.all(
      Array.from({ length: 10 }, () => reset(u.email, wrong)),
    );
    expect(results.every((result) => result.status === 400 || result.status === 429)).toBe(true);

    const row = await prisma.verificationCode.findFirstOrThrow({
      where: { userId: u.id, purpose: 'PASSWORD_RESET' },
    });
    expect(row.attempts).toBe(5);
    expect(row.consumedAt).not.toBeNull();
    await prisma?.loginAttempt.deleteMany({ where: { scope: 'RATE_LIMIT' } });
    await reset(u.email, code).expect(400);
    await login(u.email);
  });

  it('lets only one of several simultaneous resets with the same code succeed', async () => {
    const u = await makeUser('race');
    await forgot(u.email).expect(202);
    const code = lastCode(u.email);
    const results = await Promise.all([1, 2, 3, 4].map((n) => reset(u.email, code, `Race-Password-${n}00`)));
    expect(results.filter((r) => r.status === 204)).toHaveLength(1);
    expect(results.filter((r) => r.status === 400)).toHaveLength(3);
    expect(await prisma.auditLog.count({ where: { actorId: u.id, action: 'PASSWORD_RESET' } })).toBe(1);
  });

  it('validates the new password without spending the code', async () => {
    const u = await makeUser('policy');
    await forgot(u.email).expect(202);
    const code = lastCode(u.email);
    await reset(u.email, code, 'password123').expect(400);
    await reset(u.email, code, 'short').expect(400);
    await http().post('/api/v1/auth/password/reset').send({ identifier: u.email, code: 'abc', newPassword }).expect(400);
    await reset(u.email, code).expect(204);
  });

  it('changes the password only with the current one and keeps just the current session', async () => {
    const u = await makeUser('change');
    const current = await login(u.email);
    const other = await login(u.email);
    const body = (currentPassword: string, next: string) => ({ currentPassword, newPassword: next });
    const change = (auth: string | undefined, payload: object) => {
      const req = http().post('/api/v1/auth/password/change');
      return (auth ? req.set('Authorization', auth) : req).send(payload);
    };

    await change(undefined, body(oldPassword, newPassword)).expect(401);
    const wrong = await change(current.auth, body('Not-The-Password-1', newPassword)).expect(400);
    expect(wrong.body.message).toMatch(/current password/i);
    await change(current.auth, body(oldPassword, oldPassword)).expect(400);
    await change(current.auth, body(oldPassword, 'password123')).expect(400);
    await login(u.email); // still the old password

    const ok = await change(current.auth, body(oldPassword, newPassword)).expect(200);
    expect(ok.body.otherSessionsRevoked).toBe(2); // the extra login above and `other`
    expect(sent[sent.length - 1]).toMatchObject({ kind: 'notice', to: u.email, how: 'changed' });
    await http().get('/api/v1/auth/me').set('Authorization', current.auth).expect(200);
    await http().get('/api/v1/auth/me').set('Authorization', other.auth).expect(401);
    await login(u.email, newPassword);
    expect(await prisma.auditLog.count({ where: { actorId: u.id, action: 'PASSWORD_CHANGED' } })).toBe(1);
  });

  it('throttles repeated wrong current passwords', async () => {
    const u = await makeUser('throttle');
    const { auth } = await login(u.email);
    const attempt = () => http().post('/api/v1/auth/password/change').set('Authorization', auth)
      .send({ currentPassword: 'Wrong-Password-1', newPassword });
    for (let i = 0; i < 5; i += 1) await attempt().expect(400);
    await attempt().expect(429);
    // Even the right password is refused while locked.
    await http().post('/api/v1/auth/password/change').set('Authorization', auth)
      .send({ currentPassword: oldPassword, newPassword }).expect(429);
  });

  it('lists only the caller’s sessions and signs one out; foreign sessions look absent', async () => {
    const u = await makeUser('sessions');
    const v = await makeUser('sessions-other');
    const a = await login(u.email);
    const b = await login(u.email);
    const foreign = await login(v.email);

    const list = await http().get('/api/v1/auth/sessions').set('Authorization', a.auth).expect(200);
    expect(list.body.items).toHaveLength(2);
    expect(list.body.items.filter((s: { current: boolean }) => s.current)).toHaveLength(1);
    expect(JSON.stringify(list.body)).not.toMatch(/refreshTokenHash/);
    await http().get('/api/v1/auth/sessions').expect(401);

    const otherSession = (await prisma.userSession.findMany({ where: { userId: v.id } }))[0].id;
    await http().delete(`/api/v1/auth/sessions/${otherSession}`).set('Authorization', a.auth).expect(404);
    await http().get('/api/v1/auth/me').set('Authorization', foreign.auth).expect(200);

    const bId = list.body.items.find((s: { current: boolean }) => !s.current).id;
    await http().delete(`/api/v1/auth/sessions/${bId}`).set('Authorization', a.auth).expect(200);
    await http().delete(`/api/v1/auth/sessions/${bId}`).set('Authorization', a.auth).expect(404);
    await http().delete('/api/v1/auth/sessions/not-a-uuid').set('Authorization', a.auth).expect(400);
    await http().get('/api/v1/auth/me').set('Authorization', b.auth).expect(401);
  });
});
