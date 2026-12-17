import { describe, expect, it, vi } from 'vitest';
import { SessionCleanupService } from './session-cleanup.service.js';

describe('SessionCleanupService', () => {
  it('deletes expired sessions and retains recently revoked sessions', async () => {
    const deleteMany = vi.fn().mockResolvedValue({ count: 2 });
    const service = new SessionCleanupService({
      userSession: { deleteMany },
    } as never);
    const now = new Date('2026-12-17T00:00:00.000Z');

    await expect(service.cleanupExpiredSessions(now)).resolves.toBe(2);

    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { expiresAt: { lt: now } },
          { revokedAt: { lt: new Date('2026-11-17T00:00:00.000Z') } },
        ],
      },
    });
  });
});
