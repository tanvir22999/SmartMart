import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SellerService } from './seller.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('SellerService phone verification', () => {
  let service: SellerService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: vi.fn(),
      },
      category: {
        findFirst: vi.fn(),
      },
    };

    service = new SellerService(prisma as PrismaService);
  });

  it('should reject registration when the user does not exist', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      service.registerBusiness('user-123', {} as any),
    ).rejects.toThrow(
      'Verify your phone number before registering a business.',
    );

    expect(prisma.category.findFirst).not.toHaveBeenCalled();
  });

  it('should reject registration when the phone is not verified', async () => {
    prisma.user.findUnique.mockResolvedValue({
      phoneVerifiedAt: null,
    });

    await expect(
      service.registerBusiness('user-123', {} as any),
    ).rejects.toThrow(
      'Verify your phone number before registering a business.',
    );

    expect(prisma.category.findFirst).not.toHaveBeenCalled();
  });

  it('should continue to category validation when the phone is verified', async () => {
    prisma.user.findUnique.mockResolvedValue({
      phoneVerifiedAt: new Date(),
    });

    prisma.category.findFirst.mockResolvedValue(null);

    await expect(
      service.registerBusiness(
        'user-123',
        { categoryId: 'category-123' } as any,
      ),
    ).rejects.toThrow('Choose an available business category.');

    expect(prisma.category.findFirst).toHaveBeenCalled();
  });
});
