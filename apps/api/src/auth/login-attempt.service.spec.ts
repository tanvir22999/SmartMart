import {
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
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
      $queryRaw: vi.fn(),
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
    expect(executeRaw.mock.calls[0]).toContain(5);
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

  it('returns remaining retryAfterSeconds when blocked', async () => {
    const now = new Date('2026-12-27T12:00:00.000Z');
    prisma.loginAttempt.findUnique.mockResolvedValue({
      lockedUntil: new Date('2026-12-27T12:02:30.000Z'),
    });

    await expect(
      service.getBlockStatus('ACCOUNT', 'customer@example.com', now),
    ).resolves.toEqual({ blocked: true, retryAfterSeconds: 150 });
  });

  it('enforces fixed-window limits and computes accurate Retry-After', async () => {
    const now = new Date('2026-12-27T12:00:15.000Z');
    prisma.$queryRaw.mockResolvedValueOnce([
      { failedAttempts: 121, windowStartedAt: new Date('2026-12-27T12:00:00.000Z') },
    ]);

    const res = await service.consumeRateLimit('PUBLIC_READ', '127.0.0.1', 120, 60_000, now);
    expect(res).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 45,
    });
  });

  it('fails closed with 503 when counter persistence fails', async () => {
    prisma.$queryRaw.mockRejectedValueOnce(new Error('db down'));

    await expect(
      service.consumeRateLimit('PUBLIC_READ', '127.0.0.1', 120, 60_000),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});
