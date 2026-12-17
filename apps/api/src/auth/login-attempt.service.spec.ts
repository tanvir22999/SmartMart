import { InternalServerErrorException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginAttemptService } from './login-attempt.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('LoginAttemptService', () => {
  let service: LoginAttemptService;
  let prisma: any;
  let executeRaw: any;

  beforeEach(() => {
    process.env.LOGIN_ATTEMPT_SECRET =
      'test-login-attempt-secret-1234567890';

    executeRaw = vi.fn().mockResolvedValue(1);
    prisma = {
      loginAttempt: {
        findUnique: vi.fn().mockResolvedValue(null),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: vi.fn(async (callback) =>
        callback({ $executeRaw: executeRaw }),
      ),
    };

    service = new LoginAttemptService(
      prisma as PrismaService,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should return false when no lockout record exists', async () => {
    const result = await service.isBlocked(
      'ACCOUNT',
      'customer@example.com',
    );

    expect(result).toBe(false);
    expect(prisma.loginAttempt.findUnique).toHaveBeenCalled();
  });

  it('should return true when the lock has not expired', async () => {
    prisma.loginAttempt.findUnique.mockResolvedValue({
      lockedUntil: new Date(Date.now() + 60000),
    });

    const result = await service.isBlocked(
      'ACCOUNT',
      'customer@example.com',
    );

    expect(result).toBe(true);
  });

  it('should return false when the lock has expired', async () => {
    prisma.loginAttempt.findUnique.mockResolvedValue({
      lockedUntil: new Date(Date.now() - 60000),
    });

    const result = await service.isBlocked(
      'ACCOUNT',
      'customer@example.com',
    );

    expect(result).toBe(false);
  });

  it('should record an account failure in a transaction', async () => {
    await service.recordFailure(
      'ACCOUNT',
      'customer@example.com',
    );

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('should record an IP failure in a transaction', async () => {
    await service.recordFailure(
      'IP',
      '127.0.0.1',
    );

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('uses the SRS five-attempt IP lockout threshold', async () => {
    await service.recordFailure('IP', '127.0.0.1');
    const query = executeRaw.mock.calls[0][0] as { values: unknown[] };
    expect(query.values).toContain(5);
  });

  it('should delete the matching failure record after success', async () => {
    await service.recordSuccess(
      'ACCOUNT',
      'customer@example.com',
    );

    expect(prisma.loginAttempt.deleteMany).toHaveBeenCalledWith({
      where: {
        keyHash: expect.any(String),
      },
    });
  });

  it('should reject a missing or short HMAC secret', async () => {
    process.env.LOGIN_ATTEMPT_SECRET = 'short';

    await expect(
      service.isBlocked('ACCOUNT', 'customer@example.com'),
    ).rejects.toThrow(InternalServerErrorException);
  });
});
