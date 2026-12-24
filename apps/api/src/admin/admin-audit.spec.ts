import { describe, expect, it, vi } from 'vitest';
import { AdminService } from './admin.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('AdminService audit history', () => {
  it('filters and paginates audit records without dropping actor or change context', async () => {
    const items = [{ id: 'log-1', action: 'ADMIN_USER_SUSPEND', entityType: 'User', entityId: 'user-1', actorId: 'admin-1' }];
    const prisma = { auditLog: { findMany: vi.fn().mockResolvedValue(items), count: vi.fn().mockResolvedValue(1) } };
    const service = new AdminService(prisma as unknown as PrismaService);
    const result = await service.getAuditLogs({ action: 'ADMIN_USER_SUSPEND', entityType: 'User', page: 2, pageSize: 10 });
    expect(result).toMatchObject({ items, total: 1, page: 2, pageSize: 10 });
    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 10, take: 10, where: { action: 'ADMIN_USER_SUSPEND', entityType: 'User' },
    }));
  });
});
