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


describe('SellerService.updateBranchLocation', () => {
  const tx = {
    $queryRaw: vi.fn(),
    shopBranch: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  };
  const prisma = {
    $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)),
  };
  const service = new SellerService(prisma as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates coordinates only after finding the branch under the authenticated seller', async () => {
    tx.shopBranch.findFirst.mockResolvedValue({ id: 'branch-a' });
    tx.shopBranch.update.mockResolvedValue({
      id: 'branch-a',
      latitude: '23.810300',
      longitude: '90.412500',
    });

    const result = await service.updateBranchLocation('seller-a', 'branch-a', {
      latitude: 23.8103,
      longitude: 90.4125,
    });

    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(tx.shopBranch.findFirst).toHaveBeenCalledWith({
      where: { id: 'branch-a', shop: { sellerId: 'seller-a' } },
      select: { id: true },
    });
    expect(tx.shopBranch.update).toHaveBeenCalledWith({
      where: { id: 'branch-a' },
      data: { latitude: 23.8103, longitude: 90.4125 },
      select: { id: true, latitude: true, longitude: true },
    });
    expect(result).toEqual({
      branchId: 'branch-a',
      latitude: '23.810300',
      longitude: '90.412500',
    });
  });

  it('does not update a branch that belongs to another seller', async () => {
    tx.shopBranch.findFirst.mockResolvedValue(null);

    await expect(
      service.updateBranchLocation('seller-b', 'branch-a', {
        latitude: 23.8103,
        longitude: 90.4125,
      }),
    ).rejects.toThrow('Branch not found for this seller.');

    expect(tx.shopBranch.update).not.toHaveBeenCalled();
  });
});
