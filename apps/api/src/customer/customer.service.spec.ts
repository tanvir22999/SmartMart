import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerService } from './customer.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UploadsService } from '../uploads/uploads.service.js';
import { EmailOtpService } from '../auth/email-otp.service.js';

describe('CustomerService profile requirements', () => {
  let service: CustomerService;
  let prisma: any;
  let tx: any;
  let uploads: any;
  let emailOtp: any;

  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    tx = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      user: {
        findFirst: vi.fn().mockResolvedValue(null),
        update: vi.fn().mockResolvedValue({
          name: 'Updated Customer',
          language: 'en',
          avatarFileId: null,
        }),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
      storedFile: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      verificationCode: {
        findFirst: vi.fn().mockResolvedValue(null),
        count: vi.fn().mockResolvedValue(0),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        create: vi.fn().mockResolvedValue({}),
      },
    };
    prisma = {
      user: {
        findUnique: vi.fn(),
        findFirst: vi.fn().mockResolvedValue(null),
      },
      storedFile: { findFirst: vi.fn() },
      $transaction: vi.fn(async (callback) => callback(tx)),
    };
    uploads = { createAvatarLink: vi.fn().mockResolvedValue({ url: '/avatar/signed', expiresInSeconds: 3600 }) };
    emailOtp = { sendOtpEmail: vi.fn().mockResolvedValue(true) };
    service = new CustomerService(
      prisma as PrismaService,
      uploads as UploadsService,
      emailOtp as EmailOtpService,
    );
  });

  it('returns the signed avatar URL and profile contact verification state', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'customer-1',
      name: 'Customer',
      email: 'customer@example.com',
      phone: '+8801712345678',
      pendingEmail: null,
      pendingPhone: null,
      language: 'bn',
      avatarFileId: 'file-1',
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await service.getProfile('customer-1');

    expect(uploads.createAvatarLink).toHaveBeenCalledWith('file-1', 'customer-1');
    expect(result.avatarUrl).toBe('/avatar/signed');
    expect(result.phoneVerifiedAt).toBeNull();
  });

  it('rejects an avatar that is not an uploaded image owned by the signed-in user', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'customer-1',
      name: 'Customer',
      language: 'bn',
      avatarFileId: null,
    });
    prisma.storedFile.findFirst.mockResolvedValue(null);

    await expect(service.updateProfile('customer-1', {
      avatarFileId: 'file-from-another-user',
    })).rejects.toThrow('Choose an uploaded JPEG, PNG or WebP image');

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('updates profile fields and writes an audit record transactionally', async () => {
    prisma.user.findUnique
      .mockResolvedValueOnce({
        id: 'customer-1',
        name: 'Customer',
        language: 'bn',
        avatarFileId: null,
      })
      .mockResolvedValueOnce({
        id: 'customer-1',
        name: 'Updated Customer',
        email: 'customer@example.com',
        phone: '+8801712345678',
        pendingEmail: null,
        pendingPhone: null,
        language: 'en',
        avatarFileId: null,
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

    const result = await service.updateProfile('customer-1', { name: 'Updated Customer', language: 'en' });

    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'customer-1' },
      data: { name: 'Updated Customer', language: 'en' },
      select: { name: true, language: true, avatarFileId: true },
    });
    expect(tx.auditLog.create).toHaveBeenCalled();
    expect(result.name).toBe('Updated Customer');
  });


  it('makes an attached avatar permanent and gives the replaced avatar a cleanup grace period', async () => {
    prisma.user.findUnique
      .mockResolvedValueOnce({
        id: 'customer-1',
        name: 'Customer',
        language: 'bn',
        avatarFileId: 'old-avatar',
      })
      .mockResolvedValueOnce({
        id: 'customer-1',
        name: 'Customer',
        email: 'customer@example.com',
        phone: '+8801712345678',
        pendingEmail: null,
        pendingPhone: null,
        language: 'bn',
        avatarFileId: 'new-avatar',
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    prisma.storedFile.findFirst.mockResolvedValue({ id: 'new-avatar' });

    await service.updateProfile('customer-1', { avatarFileId: 'new-avatar' });

    expect(tx.storedFile.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 'new-avatar', ownerUserId: 'customer-1', status: 'UPLOADED' },
      data: { expiresAt: null },
    });
    const oldAvatarExpiry = tx.storedFile.updateMany.mock.calls[1]?.[0];
    expect(oldAvatarExpiry).toMatchObject({
      where: { id: 'old-avatar', ownerUserId: 'customer-1', status: 'UPLOADED' },
      data: { expiresAt: expect.any(Date) },
    });
    expect(oldAvatarExpiry.data.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('keeps the current email until the new address is verified', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'customer-1',
      name: 'Customer',
      email: 'old@example.com',
      phone: '+8801712345678',
      pendingEmail: null,
      pendingPhone: null,
    });

    const result = await service.requestContactChange('customer-1', { email: 'New@Example.com' });

    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'customer-1' },
      data: { pendingEmail: 'new@example.com' },
    });
    expect(tx.verificationCode.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'customer-1',
        purpose: 'EMAIL_CHANGE',
        target: 'new@example.com',
        expiresAt: expect.any(Date),
      }),
    });
    expect(emailOtp.sendOtpEmail).toHaveBeenCalledWith(expect.objectContaining({
      to: 'new@example.com',
      name: 'Customer',
      expiresInMinutes: 5,
    }));
    expect(result.deliveryStatus).toBe('SENT');
  });

  it('reports phone verification delivery as not configured in production', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'customer-1',
      name: 'Customer',
      email: 'customer@example.com',
      phone: '+8801712345678',
      pendingEmail: null,
      pendingPhone: null,
    });

    const result = await service.requestContactChange('customer-1', { phone: '01712345679' });

    expect(result.purpose).toBe('PHONE_CHANGE');
    expect(result.deliveryStatus).toBe('NOT_CONFIGURED');
    expect(emailOtp.sendOtpEmail).not.toHaveBeenCalled();
  });
});
