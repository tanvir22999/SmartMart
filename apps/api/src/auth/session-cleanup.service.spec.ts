import { describe, expect, it, vi } from 'vitest';
import { SessionCleanupService } from './session-cleanup.service.js';

describe('SessionCleanupService', () => {
  it('deletes expired sessions and retains recently revoked sessions', async () => {
    const deleteSessions = vi.fn().mockResolvedValue({ count: 2 });
    const deleteAttempts = vi.fn().mockResolvedValue({ count: 3 });
    const deleteVerificationCodes = vi.fn().mockResolvedValue({ count: 4 });
    const service = new SessionCleanupService({
      userSession: { deleteMany: deleteSessions },
      loginAttempt: { deleteMany: deleteAttempts },
      verificationCode: { deleteMany: deleteVerificationCodes },
    } as never);
    const now = new Date('2026-12-17T00:00:00.000Z');

    await expect(service.cleanupExpiredSessions(now)).resolves.toBe(9);

    expect(deleteSessions).toHaveBeenCalledWith({
      where: {
        OR: [
          { expiresAt: { lt: now } },
          { revokedAt: { lt: new Date('2026-11-17T00:00:00.000Z') } },
        ],
      },
    });
    expect(deleteAttempts).toHaveBeenCalledWith({
      where: { updatedAt: { lt: new Date('2026-12-16T00:00:00.000Z') } },
    });
    expect(deleteVerificationCodes).toHaveBeenCalledWith({
      where: { createdAt: { lt: new Date('2026-12-16T00:00:00.000Z') } },
    });
  });
});
