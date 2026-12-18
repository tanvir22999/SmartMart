import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';

// Runs only against a throwaway database, never against DATABASE_URL.
const testDatabase = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabase)('Business verification (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  let storageDir: string;
  const password = 'Test-Password-123';
  const emails: string[] = [];
  const pdf = Buffer.from('%PDF-1.7 e2e test document');

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), 'smartmart-e2e-'));
    process.env.STORAGE_DIR = storageDir;
    process.env.DATABASE_URL = testDatabase;
    process.env.JWT_ACCESS_SECRET = 'e2e-access-secret-only';
    process.env.JWT_REFRESH_SECRET = 'e2e-refresh-secret-only';
    process.env.LOGIN_ATTEMPT_SECRET = 'e2e-login-attempt-secret-1234567890';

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
  });

  afterAll(async () => {
    await prisma?.user.deleteMany({ where: { email: { in: emails } } });
    await app?.close();
    await rm(storageDir, { recursive: true, force: true });
  });

  const http = () => request(app.getHttpServer());

  async function signedInUser(role: 'CUSTOMER' | 'ADMIN' = 'CUSTOMER') {
    const n = randomInt(10_000_000, 99_999_999);
    const email = `e2e-v-${n}-${Date.now()}@example.test`;
    emails.push(email);
    const user = await prisma.user.create({
      data: {
        name: 'E2E User',
        email,
        phone: `+88018${n}`,
        passwordHash: await hash(password),
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
        roles: { create: { role } },
      },
    });
    const login = await http()
      .post('/api/v1/auth/login')
      .send({ identifier: email, password })
      .expect(200);
    return { id: user.id, auth: `Bearer ${login.body.accessToken}` };
  }

  async function seller() {
    const user = await signedInUser();
    const category = await prisma.category.findFirst({
      where: { slug: 'grocery' },
    });
    await http()
      .post('/api/v1/seller/business')
      .set('Authorization', user.auth)
      .send({
        ownerName: 'Owner',
        businessName: `Verify ${randomInt(1_000_000)}`,
        businessEmail: 'shop@example.test',
        businessPhone: '01712345678',
        addressLine: '1 Road',
        district: 'Dhaka',
        area: 'Uttara',
        latitude: 23.87,
        longitude: 90.4,
        categoryId: category.id,
        acceptAgreement: true,
      })
      .expect(201);
    return user;
  }

  async function createUpload(auth: string, mime = 'application/pdf') {
    const response = await http()
      .post('/api/v1/uploads')
      .set('Authorization', auth)
      .send({ mime, size: pdf.length })
      .expect(201);
    return response.body as { fileId: string; uploadUrl: string };
  }

  const put = (auth: string, url: string, body: Buffer) =>
    http()
      .put(url)
      .set('Authorization', auth)
      .set('Content-Type', 'application/pdf')
      .send(body);

  async function documents(auth: string) {
    const result = [];
    for (const type of ['TRADE_LICENCE', 'OWNER_NID', 'SHOP_PHOTO']) {
      const upload = await createUpload(auth);
      await put(auth, upload.uploadUrl, pdf).expect(200);
      result.push({ fileId: upload.fileId, type });
    }
    return result;
  }

  const submit = (auth: string, docs: unknown) =>
    http()
      .post('/api/v1/seller/verification')
      .set('Authorization', auth)
      .send({ tradeLicenceNo: 'TL-1', documents: docs });

  it('checks upload ownership, content, size and single use', async () => {
    const owner = await signedInUser();
    const other = await signedInUser();
    const upload = await createUpload(owner.auth);

    await put(other.auth, upload.uploadUrl, pdf).expect(404);
    await put(owner.auth, upload.uploadUrl, Buffer.from('<html>')).expect(422);
    await put(
      owner.auth,
      upload.uploadUrl,
      Buffer.alloc(5 * 1024 * 1024 + 1),
    ).expect(413);
    await put(owner.auth, upload.uploadUrl, pdf).expect(200);
    await put(owner.auth, upload.uploadUrl, pdf).expect(409);
    await http()
      .post('/api/v1/uploads')
      .set('Authorization', owner.auth)
      .send({ mime: 'text/html', size: 10 })
      .expect(400);
  });

  it('refuses incomplete or borrowed documents', async () => {
    const first = await seller();
    const second = await seller();
    const docs = await documents(first.auth);

    await submit(first.auth, docs.slice(0, 2)).expect(400);
    await submit(second.auth, docs).expect(400);
    expect(
      await prisma.businessVerification.count({
        where: { sellerId: second.id },
      }),
    ).toBe(0);
  });

  it('runs rejection, resubmission and approval with private documents', async () => {
    const owner = await seller();
    const admin = await signedInUser('ADMIN');
    const firstDocs = await documents(owner.auth);
    const first = await submit(owner.auth, firstDocs).expect(202);
    await submit(owner.auth, await documents(owner.auth)).expect(409);

    const base = `/api/v1/admin/verifications`;
    await http().get(base).set('Authorization', owner.auth).expect(403);
    await http().get(base).expect(401);

    const detail = await http()
      .get(`${base}/${first.body.id}`)
      .set('Authorization', admin.auth)
      .expect(200);
    expect(detail.body.documents).toHaveLength(3);
    expect(JSON.stringify(detail.body)).not.toContain('private/');

    const linkUrl = `${base}/${first.body.id}/documents/${detail.body.documents[0].id}/link`;
    await http().get(linkUrl).set('Authorization', owner.auth).expect(403);
    const link = await http()
      .get(linkUrl)
      .set('Authorization', admin.auth)
      .expect(200);
    const file = await http().get(link.body.url).expect(200);
    expect(file.headers['content-type']).toBe('application/pdf');
    await http().get(`${link.body.url}x`).expect(404);
    // A file link is not an access token.
    const token = link.body.url.split('/').pop();
    await http().get(base).set('Authorization', `Bearer ${token}`).expect(401);

    const decide = (id: string, body: object) =>
      http()
        .post(`${base}/${id}/decision`)
        .set('Authorization', admin.auth)
        .send(body);

    await decide(first.body.id, { decision: 'REJECT' }).expect(400);
    await decide(first.body.id, {
      decision: 'REJECT',
      reason: 'Licence is unreadable',
    }).expect(200);
    await decide(first.body.id, { decision: 'APPROVE' }).expect(409);

    const status = await http()
      .get('/api/v1/seller/verification')
      .set('Authorization', owner.auth)
      .expect(200);
    expect(status.body.reason).toBe('Licence is unreadable');
    expect(
      (await prisma.shop.findFirst({ where: { sellerId: owner.id } })).status,
    ).toBe('DRAFT');

    const again = await submit(owner.auth, await documents(owner.auth)).expect(
      202,
    );
    await decide(again.body.id, { decision: 'APPROVE' }).expect(200);

    const shop = await prisma.shop.findFirst({
      where: { sellerId: owner.id },
      include: { branches: true },
    });
    expect(shop.status).toBe('ACTIVE');
    expect(shop.branches[0].status).toBe('ACTIVE');
    await submit(owner.auth, await documents(owner.auth)).expect(409);

    const log = await prisma.auditLog.findFirst({
      where: { entityId: again.body.id, actorId: admin.id },
    });
    expect(log.action).toBe('VERIFICATION_APPROVED');
    await expect(
      prisma.auditLog.delete({ where: { id: log.id } }),
    ).rejects.toThrow();
  });

  it('expires unfilled upload slots instead of locking the user out', async () => {
    const owner = await signedInUser();
    const old = new Date(Date.now() - 2 * 3600 * 1000); // older than the 1 hour default
    // 20 abandoned slots would block every further upload.
    for (let i = 0; i < 20; i++) {
      const slot = await createUpload(owner.auth);
      await prisma.storedFile.update({ where: { id: slot.fileId }, data: { createdAt: old } });
    }
    const fresh = await createUpload(owner.auth);
    expect(await prisma.storedFile.count({ where: { ownerUserId: owner.id, status: 'PENDING' } })).toBe(1);

    // A slot that expired before its bytes arrived is refused.
    const late = await createUpload(owner.auth);
    await prisma.storedFile.update({ where: { id: late.fileId }, data: { createdAt: old } });
    await put(owner.auth, late.uploadUrl, pdf).expect(410);
    await put(owner.auth, fresh.uploadUrl, pdf).expect(200);

    // Unexpired slots still count against the limit of 20.
    const busy = await signedInUser();
    for (let i = 0; i < 20; i++) await createUpload(busy.auth);
    await http().post('/api/v1/uploads').set('Authorization', busy.auth).send({ mime: 'application/pdf', size: 10 }).expect(409);
  });

  it('never deletes an uploaded file when slots expire', async () => {
    const owner = await signedInUser();
    const done = await createUpload(owner.auth);
    await put(owner.auth, done.uploadUrl, pdf).expect(200);
    await prisma.storedFile.update({ where: { id: done.fileId }, data: { createdAt: new Date(Date.now() - 48 * 3600 * 1000) } });
    await createUpload(owner.auth);
    expect(await prisma.storedFile.count({ where: { id: done.fileId, status: 'UPLOADED' } })).toBe(1);
  });

  it('lets only one of several simultaneous decisions on a request win', async () => {
    const owner = await seller();
    const admin = await signedInUser('ADMIN');
    const submitted = await submit(owner.auth, await documents(owner.auth)).expect(202);
    const decide = (body: object) =>
      http()
        .post(`/api/v1/admin/verifications/${submitted.body.id}/decision`)
        .set('Authorization', admin.auth)
        .send(body);
    const results = await Promise.all([
      decide({ decision: 'APPROVE' }),
      decide({ decision: 'REJECT', reason: 'Blurry documents' }),
      decide({ decision: 'APPROVE' }),
      decide({ decision: 'REJECT', reason: 'Blurry documents' }),
    ]);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(3);

    const verification = await prisma.businessVerification.findUnique({ where: { id: submitted.body.id } });
    const profile = await prisma.sellerProfile.findUnique({ where: { userId: owner.id } });
    const shop = await prisma.shop.findFirst({ where: { sellerId: owner.id } });
    // The three records must agree with the one decision that won.
    if (verification.status === 'APPROVED') {
      expect(profile.status).toBe('APPROVED');
      expect(shop.status).toBe('ACTIVE');
    } else {
      expect(profile.status).not.toBe('APPROVED');
      expect(shop.status).not.toBe('ACTIVE');
    }
  });
});
