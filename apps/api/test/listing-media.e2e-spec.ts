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

// FR-SEL-008 acceptance evidence over the real HTTP stack: upload intent -> raw bytes -> attach.
// Thumbnail/derivative generation is NOT covered: no approved variant contract exists (LMD-01..03).
describe.skipIf(!testDatabase)('Listing media upload and management (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  let storageDir: string;
  const password = 'Test-Password-123';
  const emails: string[] = [];
  const tag = `zm${randomInt(100000, 999999)}`;
  let categoryId: string;
  let setupFailed = false;

  beforeAll(async () => {
    try {
      storageDir = await mkdtemp(join(tmpdir(), 'smartmart-media-e2e-'));
      process.env.STORAGE_DIR = storageDir;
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
      categoryId = (await prisma.category.findFirst({ where: { slug: 'grocery' } })).id;
    } catch (error) {
      setupFailed = true;
      throw error;
    }
  });

  afterAll(async () => {
    const cleanupErrors: unknown[] = [];

    if (prisma) {
      try {
        const users = await prisma.user.findMany({
          where: { email: { in: emails } },
          select: { id: true },
        });
        const ids = users.map((u: { id: string }) => u.id);
        const shops = await prisma.shop.findMany({
          where: { sellerId: { in: ids } },
          select: { id: true },
        });
        const shopIds = shops.map((s: { id: string }) => s.id);
        await prisma.$executeRaw`
          UPDATE "Listing"
          SET "status" = 'ARCHIVED'
          WHERE "shopId" = ANY(${shopIds}::uuid[])
        `;
      } catch (error) {
        cleanupErrors.push(error);
      }
    }

    try {
      await app?.close();
    } catch (error) {
      cleanupErrors.push(error);
    }

    if (storageDir) {
      try {
        await rm(storageDir, { recursive: true, force: true });
      } catch (error) {
        cleanupErrors.push(error);
      }
    }

    if (!setupFailed && cleanupErrors.length > 0) {
      throw new AggregateError(cleanupErrors, 'E2E cleanup failed');
    }
  });

  const http = () => request(app.getHttpServer());

  async function user() {
    const n = randomInt(10_000_000, 99_999_999);
    const email = `e2e-m-${n}-${Date.now()}@example.test`;
    emails.push(email);
    const created = await prisma.user.create({
      data: {
        name: 'E2E User', email, phone: `+88017${n}`, passwordHash: await hash(password),
        status: 'ACTIVE', emailVerifiedAt: new Date(), phoneVerifiedAt: new Date(),
        roles: { create: { role: 'CUSTOMER' } },
      },
    });
    const login = await http().post('/api/v1/auth/login').send({ identifier: email, password }).expect(200);
    return { id: created.id as string, auth: `Bearer ${login.body.accessToken}` };
  }

  async function seller() {
    const u = await user();
    await http().post('/api/v1/seller/business').set('Authorization', u.auth).send({
      ownerName: 'Owner', businessName: `Shop ${tag} ${randomInt(1_000_000)}`, businessEmail: 'shop@example.test',
      businessPhone: '01712345678', addressLine: '1 Road', district: 'Dhaka', area: 'Uttara',
      latitude: 23.87, longitude: 90.4, categoryId, acceptAgreement: true,
    }).expect(201);
    const shop = await prisma.shop.findFirst({ where: { sellerId: u.id }, include: { branches: true } });
    await prisma.sellerProfile.update({ where: { userId: u.id }, data: { status: 'APPROVED' } });
    await prisma.shop.update({ where: { id: shop.id }, data: { status: 'ACTIVE' } });
    await prisma.shopBranch.updateMany({ where: { shopId: shop.id }, data: { status: 'ACTIVE' } });
    return { ...u, shopId: shop.id as string, branchId: shop.branches[0].id as string };
  }

  async function newListing(s: { auth: string; branchId: string }) {
    const product = await prisma.product.create({
      data: {
        categoryId, nameEn: `${tag} Media Item ${randomInt(1_000_000)}`, status: 'ACTIVE',
        variants: { create: { variantKey: 'default', attributes: {} } },
      },
      include: { variants: true },
    });
    const res = await http().post('/api/v1/seller/listings').set('Authorization', s.auth).send({
      variantId: product.variants[0].id, condition: 'NEW', regularPrice: 1000,
      stock: [{ branchId: s.branchId, quantity: 5 }],
    }).expect(201);
    return res.body.listing.id as string;
  }

  // --- minimal valid PNG with a tEXt (metadata) chunk ---
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const head = Buffer.alloc(4);
    head.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([head, body, crc]);
  };
  const SECRET_TEXT = 'GPSLatitude=23.8103;secret-location-marker';
  function png(withMetadata = true): Buffer {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(1, 0);
    ihdr.writeUInt32BE(1, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 2; // RGB
    // 1x1 RGB pixel, filter byte 0, deflate (zlib) stored block.
    const idat = Buffer.from([0x78, 0x01, 0x01, 0x04, 0x00, 0xfb, 0xff, 0x00, 0xff, 0x00, 0x00, 0x03, 0x01, 0x01, 0x00]);
    return Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', ihdr),
      ...(withMetadata ? [chunk('tEXt', Buffer.from(`Comment\0${SECRET_TEXT}`))] : []),
      chunk('IDAT', idat),
      chunk('IEND', Buffer.alloc(0)),
    ]);
  }

  function intent(auth: string, mime = 'image/png', size = 100) {
    return http().post('/api/v1/uploads').set('Authorization', auth).send({ mime, size });
  }
  async function uploadPng(auth: string, bytes: Buffer = png()) {
    const created = await intent(auth, 'image/png', bytes.length).expect(201);
    await http().put(created.body.uploadUrl).set('Authorization', auth)
      .set('Content-Type', 'image/png').send(bytes).expect(200);
    return created.body.fileId as string;
  }
  const attach = (s: { auth: string }, listingId: string, fileId: string, extra: object = {}) =>
    http().post(`/api/v1/seller/listings/${listingId}/media/images`).set('Authorization', s.auth)
      .send({ fileId, altText: 'Front of the product', ...extra });

  it('requires authentication to request an upload', async () => {
    await http().post('/api/v1/uploads').send({ mime: 'image/png', size: 10 }).expect(401);
  });

  it('rejects unsupported types and declared sizes over 5 MB before any bytes are sent', async () => {
    const u = await user();
    await intent(u.auth, 'image/gif', 100).expect(400);
    await intent(u.auth, 'text/html', 100).expect(400);
    await intent(u.auth, 'image/png', 5 * 1024 * 1024 + 1).expect(400);
    await intent(u.auth, 'image/png', 0).expect(400);
  });

  it('rejects bytes that do not match the declared type, then accepts a valid retry', async () => {
    const u = await user();
    const created = await intent(u.auth, 'image/png', 50).expect(201);
    await http().put(created.body.uploadUrl).set('Authorization', u.auth)
      .set('Content-Type', 'image/png').send(Buffer.from('<html><script>alert(1)</script></html>')).expect(422);
    // A PDF payload declared as PNG is also refused.
    await http().put(created.body.uploadUrl).set('Authorization', u.auth)
      .set('Content-Type', 'image/png').send(Buffer.from('%PDF-1.4 fake')).expect(422);
    const afterFail = await prisma.storedFile.findUnique({ where: { id: created.body.fileId } });
    expect(afterFail.status).toBe('PENDING');
    // The same upload slot can be retried with the correct bytes.
    await http().put(created.body.uploadUrl).set('Authorization', u.auth)
      .set('Content-Type', 'image/png').send(png()).expect(200);
  });

  it('rejects an empty body, a body over 5 MB, a truncated PNG, and then recovers', async () => {
    const u = await user();
    const created = await intent(u.auth, 'image/png', 50).expect(201);
    await http().put(created.body.uploadUrl).set('Authorization', u.auth)
      .set('Content-Type', 'image/png').send(Buffer.alloc(0)).expect(400);
    const big = Buffer.concat([png(false), Buffer.alloc(5 * 1024 * 1024 + 1)]);
    await http().put(created.body.uploadUrl).set('Authorization', u.auth)
      .set('Content-Type', 'image/png').send(big).expect(413);
    // PNG signature followed by a chunk whose declared length exceeds the data.
    const truncated = Buffer.concat([png(false).subarray(0, 8), Buffer.from([0, 0, 0xff, 0xff, 0x49, 0x48, 0x44, 0x52])]);
    await http().put(created.body.uploadUrl).set('Authorization', u.auth)
      .set('Content-Type', 'image/png').send(truncated).expect(422);
    const state = await prisma.storedFile.findUnique({ where: { id: created.body.fileId } });
    expect(state.status).toBe('PENDING');
    await http().put(created.body.uploadUrl).set('Authorization', u.auth)
      .set('Content-Type', 'image/png').send(png()).expect(200);
  });

  it('does not let another account upload into someone else\'s slot, or upload twice', async () => {
    const a = await user();
    const b = await user();
    const created = await intent(a.auth).expect(201);
    await http().put(created.body.uploadUrl).set('Authorization', b.auth)
      .set('Content-Type', 'image/png').send(png()).expect(404);
    await http().put(created.body.uploadUrl).set('Authorization', a.auth)
      .set('Content-Type', 'image/png').send(png()).expect(200);
    await http().put(created.body.uploadUrl).set('Authorization', a.auth)
      .set('Content-Type', 'image/png').send(png()).expect(409);
  });

  it('strips embedded metadata from the stored image and serves only public listing media', async () => {
    const s = await seller();
    const listingId = await newListing(s);
    const fileId = await uploadPng(s.auth, png(true));
    await attach(s, listingId, fileId).expect(201);
    const media = await prisma.listingMedia.findFirst({ where: { listingId } });
    expect(media).toMatchObject({ isCover: true, sortOrder: 0, altText: 'Front of the product' });

    const served = await http().get(`/api/v1/files/listing-media/${media.id}`).expect(200);
    expect(served.headers['content-type']).toContain('image/png');
    expect(served.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.from(served.body).includes(Buffer.from(SECRET_TEXT))).toBe(false);
    expect(Buffer.from(served.body).includes(Buffer.from('tEXt'))).toBe(false);

    // Hidden once the listing is no longer publicly visible.
    await prisma.listing.update({ where: { id: listingId }, data: { status: 'ARCHIVED' } });
    await http().get(`/api/v1/files/listing-media/${media.id}`).expect(404);
  });

  it('refuses attach by another seller, and of an unfinished, foreign or reused upload', async () => {
    const a = await seller();
    const b = await seller();
    const listingA = await newListing(a);
    const listingB = await newListing(b);

    const fileA = await uploadPng(a.auth);
    await attach(b, listingA, fileA).expect(404); // not B's listing
    await attach(b, listingB, fileA).expect(404); // not B's upload

    const pending = (await intent(a.auth).expect(201)).body.fileId as string; // never uploaded
    await attach(a, listingA, pending).expect(404);

    await attach(a, listingA, fileA).expect(201);
    const listingA2 = await newListing(a);
    await attach(a, listingA2, fileA).expect(404); // already attached
    await attach(a, listingA, fileA).expect(404);
  });

  it('validates alt text and refuses a ninth image', async () => {
    const s = await seller();
    const listingId = await newListing(s);
    const first = await uploadPng(s.auth);
    await attach(s, listingId, first, { altText: 'ab' }).expect(400);
    await attach(s, listingId, first, { altText: 'x'.repeat(201) }).expect(400);
    await attach(s, listingId, first).expect(201);
    for (let i = 1; i < 8; i++) await attach(s, listingId, await uploadPng(s.auth)).expect(201);
    const ninth = await uploadPng(s.auth);
    await attach(s, listingId, ninth).expect(422);
    expect(await prisma.listingMedia.count({ where: { listingId, type: 'IMAGE' } })).toBe(8);
    // The refused upload remains unattached and reusable elsewhere.
    const other = await newListing(s);
    await attach(s, other, ninth).expect(201);
  });

  it('keeps exactly one cover through add, reorder, alt-text edit and removal', async () => {
    const s = await seller();
    const listingId = await newListing(s);
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      await attach(s, listingId, await uploadPng(s.auth), { isCover: i === 1 }).expect(201);
    }
    const rows = await prisma.listingMedia.findMany({ where: { listingId }, orderBy: { sortOrder: 'asc' } });
    rows.forEach((r: { id: string }) => ids.push(r.id));
    expect(rows.filter((r: { isCover: boolean }) => r.isCover)).toHaveLength(1);
    expect(rows[1].isCover).toBe(true);

    const order = [ids[2]!, ids[0]!, ids[1]!];
    await http().patch(`/api/v1/seller/listings/${listingId}/media/order`).set('Authorization', s.auth)
      .send({ mediaIds: order, coverMediaId: ids[2] }).expect(200);
    const reordered = await prisma.listingMedia.findMany({ where: { listingId }, orderBy: { sortOrder: 'asc' } });
    expect(reordered.map((r: { id: string }) => r.id)).toEqual(order);
    expect(reordered.filter((r: { isCover: boolean }) => r.isCover).map((r: { id: string }) => r.id)).toEqual([ids[2]]);

    // Incomplete or duplicated orders are refused and change nothing.
    await http().patch(`/api/v1/seller/listings/${listingId}/media/order`).set('Authorization', s.auth)
      .send({ mediaIds: [ids[0]!, ids[1]!] }).expect(400);
    await http().patch(`/api/v1/seller/listings/${listingId}/media/order`).set('Authorization', s.auth)
      .send({ mediaIds: [ids[0]!, ids[0]!, ids[1]!] }).expect(400);

    await http().patch(`/api/v1/seller/listings/${listingId}/media/${ids[0]}`).set('Authorization', s.auth)
      .send({ altText: 'Updated description' }).expect(200);
    expect((await prisma.listingMedia.findUnique({ where: { id: ids[0] } })).altText).toBe('Updated description');

    await http().delete(`/api/v1/seller/listings/${listingId}/media/${ids[2]}`).set('Authorization', s.auth).expect(200);
    const remaining = await prisma.listingMedia.findMany({ where: { listingId }, orderBy: { sortOrder: 'asc' } });
    expect(remaining).toHaveLength(2);
    expect(remaining.filter((r: { isCover: boolean }) => r.isCover)).toHaveLength(1);
    expect(remaining.map((r: { sortOrder: number }) => r.sortOrder)).toEqual([0, 1]);
  });

  it('attaches each upload at most once when two listings race for it', async () => {
    const s = await seller();
    const one = await newListing(s);
    const two = await newListing(s);
    const fileId = await uploadPng(s.auth);
    const results = await Promise.all([attach(s, one, fileId), attach(s, two, fileId)]);
    const codes = results.map((r) => r.status).sort((x, y) => x - y);
    expect(codes.filter((c) => c === 201)).toHaveLength(1);
    expect(await prisma.listingMedia.count({ where: { fileId } })).toBe(1);
  });

  it('never exceeds eight images or two covers under concurrent attaches', async () => {
    const s = await seller();
    const listingId = await newListing(s);
    const files: string[] = [];
    for (let i = 0; i < 10; i++) files.push(await uploadPng(s.auth));
    const results = await Promise.all(files.map((f) => attach(s, listingId, f, { isCover: true })));
    const ok = results.filter((r) => r.status === 201).length;
    const rows = await prisma.listingMedia.findMany({ where: { listingId, type: 'IMAGE' } });
    expect(rows.length).toBe(ok);
    expect(rows.length).toBeLessThanOrEqual(8);
    expect(rows.filter((r: { isCover: boolean }) => r.isCover)).toHaveLength(1);
    // Only retryable concurrency conflicts or the documented cap may refuse an attach.
    for (const r of results.filter((x) => x.status !== 201)) expect([409, 422]).toContain(r.status);
  });
});
