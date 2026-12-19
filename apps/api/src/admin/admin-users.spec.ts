import { describe, expect, it, vi } from 'vitest';
import { AdminService } from './admin.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('AdminService user management', () => {
  it('searches users with role/status filters and bounded pagination', async () => {
    const prisma = {
      user: { findMany: vi.fn().mockResolvedValue([{ id: 'u1', name: 'A' }]), count: vi.fn().mockResolvedValue(1) },
    };
    const service = new AdminService(prisma as unknown as PrismaService);
    const result = await service.getUsers({ q: 'A', role: 'CUSTOMER', status: 'ACTIVE', page: 2, pageSize: 10 });
    expect(result).toMatchObject({ total: 1, page: 2, pageSize: 10, pageCount: 1 });
    expect(prisma.user.findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 10, take: 10,
      where: expect.objectContaining({
        status: 'ACTIVE',
        roles: { some: { role: 'CUSTOMER' } },
        OR: expect.arrayContaining([{ name: { contains: 'A', mode: 'insensitive' } }]),
      }),
    }));
  });

  it('suspends an active account, revokes sessions and writes an audit record atomically', async () => {
    const tx = {
      user: {
        findUnique: vi.fn().mockResolvedValue({ id: 'customer-1', status: 'ACTIVE', roles: [{ role: 'CUSTOMER' }] }),
        update: vi.fn().mockResolvedValue({}),
      },
      userSession: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const prisma = { $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)) };
    const service = new AdminService(prisma as unknown as PrismaService);
    const result = await service.changeUserStatus('admin-1', 'customer-1', 'SUSPENDED', 'Fraud investigation', '127.0.0.1');
    expect(result).toEqual({ userId: 'customer-1', status: 'SUSPENDED', replayed: false, notification: 'NOT_SENT' });
    expect(tx.userSession.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'customer-1', revokedAt: null },
    }));
    expect(tx.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        actorId: 'admin-1', action: 'ADMIN_USER_SUSPEND', entityType: 'User',
        entityId: 'customer-1', after: expect.objectContaining({ status: 'SUSPENDED', reason: 'Fraud investigation', sellerStatus: null }), before: { status: 'ACTIVE', sellerStatus: null }, ipAddress: '127.0.0.1',
      }),
    }));
  });


  it('records the persisted seller status and attempts customer notification after the transaction', async () => {
    const tx = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'seller-1', name: 'Seller One', email: 'seller@example.com',
          status: 'ACTIVE', roles: [{ role: 'BUSINESS' }],
          sellerProfile: { status: 'APPROVED' },
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      sellerProfile: { update: vi.fn().mockResolvedValue({}) },
      userSession: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const prisma = { $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)) };
    const emailOtp = { sendAccountStatusNotice: vi.fn().mockResolvedValue(true) };
    const service = new AdminService(prisma as unknown as PrismaService, emailOtp as never);

    const result = await service.changeUserStatus('admin-1', 'seller-1', 'SUSPENDED', 'Policy violation');
    expect(result).toMatchObject({ status: 'SUSPENDED', notification: 'SENT' });
    expect(tx.sellerProfile.update).toHaveBeenCalledWith({
      where: { userId: 'seller-1' }, data: { status: 'SUSPENDED' },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        before: { status: 'ACTIVE', sellerStatus: 'APPROVED' },
        after: { status: 'SUSPENDED', sellerStatus: 'SUSPENDED', reason: 'Policy violation' },
      }),
    }));
    expect(emailOtp.sendAccountStatusNotice).toHaveBeenCalledWith({
      to: 'seller@example.com', name: 'Seller One', status: 'SUSPENDED', reason: 'Policy violation',
    });
  });

  it('prevents suspending administrator accounts and self-suspension', async () => {
    const tx = { user: { findUnique: vi.fn().mockResolvedValue({ id: 'admin-2', status: 'ACTIVE', roles: [{ role: 'ADMIN' }] }) } };
    const prisma = { $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)) };
    const service = new AdminService(prisma as unknown as PrismaService);
    await expect(service.changeUserStatus('admin-1', 'admin-2', 'SUSPENDED', 'Security reason')).rejects.toThrow(/Administrator accounts/);
    await expect(service.changeUserStatus('admin-1', 'admin-1', 'SUSPENDED', 'Security reason')).rejects.toThrow(/own account/);
  });
});
