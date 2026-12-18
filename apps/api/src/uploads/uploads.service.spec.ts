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
      where: expect.objectContaining({ document: null, avatarFor: null }),
    }));
    expect(prisma.storedFile.findMany).toHaveBeenCalledWith({
      where: { status: 'EXPIRED', document: null, avatarFor: null },
      select: { id: true, objectKey: true },
    });
    expect(storage.delete).not.toHaveBeenCalled();
  });
});
