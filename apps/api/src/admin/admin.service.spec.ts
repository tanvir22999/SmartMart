import { describe, expect, it, vi } from 'vitest';
import { AdminService } from './admin.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('AdminService dashboard', () => {
  it('counts sellers with recent activity using session last-used time', async () => {
    const prisma = {
      user: { count: vi.fn().mockResolvedValue(0) },
      sellerProfile: {
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn().mockResolvedValue([{ userId: 'seller-1' }]),
      },
      product: { count: vi.fn().mockResolvedValue(0) },
      listing: { count: vi.fn().mockResolvedValue(0) },
      userSession: {
        findMany: vi.fn().mockResolvedValue([{ userId: 'seller-1' }]),
      },
      stockMovement: { findMany: vi.fn().mockResolvedValue([]) },
    };
    const service = new AdminService(prisma as unknown as PrismaService);

    const result = await service.getDashboard({});

    expect(result.sellers.activeLast30Days).toBe(1);
    expect(prisma.userSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: { in: ['seller-1'] },
          OR: [
            { lastUsedAt: { gte: expect.any(Date) } },
            { lastUsedAt: null, createdAt: { gte: expect.any(Date) } },
          ],
        }),
        distinct: ['userId'],
      }),
    );
  });
});
