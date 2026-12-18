import { describe, expect, it, vi, beforeEach } from 'vitest';
import { SellerService } from './seller.service.js';

describe('SellerService.getDashboard', () => {
  const prisma = {
    sellerProfile: { findUnique: vi.fn() },
    shop: { count: vi.fn() },
    shopBranch: { count: vi.fn() },
    listing: { groupBy: vi.fn() },
    inventory: { aggregate: vi.fn() },
    $queryRaw: vi.fn(),
    offlineSale: { groupBy: vi.fn(), findMany: vi.fn() },
  };
  const service = new SellerService(prisma as never);

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.sellerProfile.findUnique.mockResolvedValue({ businessName: 'Seller Shop', status: 'APPROVED', rejectionReason: null });
    prisma.shop.count.mockResolvedValue(2);
    prisma.shopBranch.count.mockResolvedValue(3);
    prisma.listing.groupBy.mockResolvedValue([
      { status: 'ACTIVE', _count: { _all: 4 } },
      { status: 'DRAFT', _count: { _all: 2 } },
    ]);
    prisma.inventory.aggregate.mockResolvedValue({
      _count: { _all: 5 }, _sum: { onHand: 25, reserved: 4 },
    });
    prisma.$queryRaw.mockResolvedValue([{ lowStock: 2n, outOfStock: 1n }]);
    prisma.offlineSale.groupBy.mockResolvedValue([
      { status: 'COMPLETED', _count: { _all: 7 }, _sum: { totalAmount: 1234.5 } },
      { status: 'VOIDED', _count: { _all: 1 }, _sum: { totalAmount: 100 } },
    ]);
    prisma.offlineSale.findMany.mockResolvedValue([
      { id: 'sale-1', soldAt: new Date('2026-12-18T09:00:00Z'), totalAmount: 99.5, branch: { name: 'Dhanmondi' } },
    ]);
  });

  it('returns only seller-scoped real metrics and marks online orders unavailable', async () => {
    const result = await service.getDashboard('seller-1');
    expect(prisma.shop.count).toHaveBeenCalledWith({ where: { sellerId: 'seller-1' } });
    expect(prisma.shopBranch.count).toHaveBeenCalledWith({ where: { shop: { sellerId: 'seller-1' } } });
    expect(prisma.listing.groupBy).toHaveBeenCalledWith(expect.objectContaining({
      where: { deletedAt: null, shop: { sellerId: 'seller-1' } },
    }));
    expect(prisma.inventory.aggregate).toHaveBeenCalledWith(expect.objectContaining({
      where: { listing: { deletedAt: null, shop: { sellerId: 'seller-1' } } },
    }));
    expect(result.inventory.available).toBe(21);
    expect(result.inventory.lowStock).toBe(2);
    expect(result.inventory.outOfStock).toBe(1);
    expect(result.listings.active).toBe(4);
    expect(result.offlineSales30Days.completedAmount).toBe(1234.5);
    expect(result.offlineSales30Days.completedCount).toBe(7);
    expect(result.onlineOrders).toEqual({ available: false, reason: 'ORDER_API_NOT_MERGED' });
  });

  it('returns a truthful empty profile when seller registration does not exist', async () => {
    prisma.sellerProfile.findUnique.mockResolvedValue(null);
    const result = await service.getDashboard('new-user');
    expect(result.profile.status).toBe('NOT_REGISTERED');
    expect(result.shops).toBe(2);
  });
});
