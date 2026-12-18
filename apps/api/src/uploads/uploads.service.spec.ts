import { describe, expect, it, vi } from 'vitest';
import { UploadsService } from './uploads.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageProvider } from '../storage/storage.provider.js';
import { JwtService } from '@nestjs/jwt';

describe('UploadsService avatar retention', () => {
  it('does not expire or delete a file currently attached as a user avatar', async () => {
    const prisma = {
      storedFile: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        findMany: vi.fn().mockResolvedValue([]),
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const storage = { delete: vi.fn(), get: vi.fn(), put: vi.fn() };
    const jwt = { signAsync: vi.fn(), verifyAsync: vi.fn() };
    const service = new UploadsService(
      prisma as unknown as PrismaService,
      storage as unknown as StorageProvider,
      jwt as unknown as JwtService,
    );

    await service.cleanupExpiredUploads();

    expect(prisma.storedFile.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ document: null, avatarFor: null, listingMedia: null }),
    }));
    expect(prisma.storedFile.findMany).toHaveBeenCalledWith({
      where: { status: 'EXPIRED', document: null, avatarFor: null, listingMedia: null },
      select: { id: true, objectKey: true },
    });
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('serves an attached image only while its listing and product are public', async () => {
    const storedFile = { mime: 'image/jpeg', objectKey: 'private/seller/photo' };
    const prisma = {
      storedFile: {
        updateMany: vi.fn(),
        findMany: vi.fn(),
        deleteMany: vi.fn(),
      },
      listingMedia: {
        findFirst: vi.fn().mockResolvedValue({ file: storedFile }),
      },
    };
    const storage = { delete: vi.fn(), get: vi.fn().mockResolvedValue(Buffer.from('image')), put: vi.fn() };
    const jwt = { signAsync: vi.fn(), verifyAsync: vi.fn() };
    const service = new UploadsService(
      prisma as unknown as PrismaService,
      storage as unknown as StorageProvider,
      jwt as unknown as JwtService,
    );

    const result = await service.readPublicListingMedia('media-1');

    expect(prisma.listingMedia.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 'media-1',
        type: 'IMAGE',
        file: { is: { status: 'UPLOADED' } },
        listing: expect.objectContaining({ is: expect.objectContaining({
          status: 'ACTIVE',
          deletedAt: null,
          shop: { is: { status: 'ACTIVE', seller: { is: { status: 'APPROVED' } } } },
        }) }),
      }),
      select: { file: { select: { mime: true, objectKey: true } } },
    });
    expect(result).toEqual({ mime: 'image/jpeg', data: Buffer.from('image') });
    expect(storage.get).toHaveBeenCalledWith('private/seller/photo');
  });

  it('does not expose an image if the listing is not publicly visible', async () => {
    const prisma = {
      listingMedia: { findFirst: vi.fn().mockResolvedValue(null) },
    };
    const storage = { delete: vi.fn(), get: vi.fn(), put: vi.fn() };
    const service = new UploadsService(
      prisma as unknown as PrismaService,
      storage as unknown as StorageProvider,
      {} as JwtService,
    );

    await expect(service.readPublicListingMedia('media-private')).rejects.toThrow('Listing image not found.');
    expect(storage.get).not.toHaveBeenCalled();
  });
});
