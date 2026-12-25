import { describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { AdminService } from './admin.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('AdminService customer investigation', () => {
  it('returns masked customer contacts, verification and timestamps, and audits profile views', async () => {
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    const prisma = {
      user: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'customer-1', name: 'Customer One', email: 'customer@example.com',
          phone: '+8801712345678', status: 'ACTIVE', language: 'bn',
          emailVerifiedAt: createdAt, phoneVerifiedAt: null, createdAt, updatedAt: createdAt,
          customerProfile: { createdAt, updatedAt: createdAt },
        }),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
      userSession: {
        count: vi.fn().mockResolvedValueOnce(3).mockResolvedValueOnce(1),
        findFirst: vi.fn().mockResolvedValue({ lastUsedAt: createdAt, createdAt }),
      },
    };
    const service = new AdminService(prisma as unknown as PrismaService);
    const result = await service.getCustomerDetail('admin-1', 'customer-1', '127.0.0.1');

    expect(result).toMatchObject({
      id: 'customer-1', email: 'c***@example.com', phone: '**********5678',
      status: 'ACTIVE', verification: { emailVerified: true, phoneVerified: false },
      sessionActivity: { total: 3, active: 1, lastSeenAt: createdAt },
      orderHistoryAvailable: false,
    });
    expect(JSON.stringify(result)).not.toMatch(/passwordHash|refreshTokenHash|otp|recoveryCode|mfaSecret/i);
    expect(prisma.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        actorId: 'admin-1', action: 'ADMIN_CUSTOMER_VIEW',
        entityType: 'User', entityId: 'customer-1', ipAddress: '127.0.0.1',
      }),
    }));
  });

  it('does not disclose a non-customer account through customer detail', async () => {
    const prisma = {
      user: { findFirst: vi.fn().mockResolvedValue(null) },
      auditLog: { create: vi.fn() },
      userSession: { count: vi.fn(), findFirst: vi.fn() },
    };
    const service = new AdminService(prisma as unknown as PrismaService);
    await expect(service.getCustomerDetail('admin-1', 'seller-1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('paginates customer audit activity and only returns allowlisted snapshot fields', async () => {
    const prisma = {
      user: { findFirst: vi.fn().mockResolvedValue({ id: 'customer-1' }) },
      auditLog: {
        findMany: vi.fn().mockResolvedValue([{
          id: 'audit-1', actorId: 'admin-1', action: 'ADMIN_USER_SUSPEND',
          before: { status: 'ACTIVE', email: 'private@example.com' },
          after: { status: 'SUSPENDED', reason: 'Abuse report', passwordHash: 'never-return' },
          ipAddress: '127.0.0.1', createdAt: new Date(),
        }]),
        count: vi.fn().mockResolvedValue(21),
      },
    };
    const service = new AdminService(prisma as unknown as PrismaService);
    const result = await service.getCustomerActivity('customer-1', { page: 2, pageSize: 10 });
    expect(result).toMatchObject({
      total: 21, page: 2, pageSize: 10, pageCount: 3,
      items: [{ before: { status: 'ACTIVE' }, after: { status: 'SUSPENDED', reason: 'Abuse report' } }],
    });
    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 10, take: 10, where: { entityType: 'User', entityId: 'customer-1' },
    }));
    expect(JSON.stringify(result)).not.toContain('private@example.com');
    expect(JSON.stringify(result)).not.toContain('never-return');
  });
});
