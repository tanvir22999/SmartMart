import {
  ExecutionContext,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeClientIp, RateLimitGuard } from './rate-limit.guard.js';
import {
  RATE_LIMIT_LIMITS,
  RATE_LIMIT_POLICY_KEY,
  type RateLimitPolicy,
} from './rate-limit.decorator.js';
import type { LoginAttemptService } from './login-attempt.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('RateLimitGuard (NFR-SEC-04)', () => {
  const originalEnabled = process.env.RATE_LIMIT_ENABLED;
  const originalSecret = process.env.JWT_ACCESS_SECRET;

  let reflector: { getAllAndOverride: ReturnType<typeof vi.fn> };
  let jwtService: { verifyAsync: ReturnType<typeof vi.fn> };
  let prisma: { userSession: { findFirst: ReturnType<typeof vi.fn> } };
  let attempts: { consumeRateLimit: ReturnType<typeof vi.fn> };
  let guard: RateLimitGuard;

  const makeContext = (opts: {
    method?: string;
    ip?: string;
    authorization?: string;
    body?: Record<string, unknown>;
  }) => {
    const setHeader = vi.fn();
    const request = {
      method: opts.method ?? 'GET',
      ip: 'ip' in opts ? opts.ip : '127.0.0.1',
      headers: opts.authorization ? { authorization: opts.authorization } : {},
      body: opts.body ?? {},
    };
    const response = { setHeader };
    const context = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    } as unknown as ExecutionContext;
    return { context, setHeader };
  };

  beforeEach(() => {
    process.env.RATE_LIMIT_ENABLED = '1';
    process.env.JWT_ACCESS_SECRET = 'unit-test-jwt-secret-1234567890';
    reflector = { getAllAndOverride: vi.fn() };
    jwtService = { verifyAsync: vi.fn() };
    prisma = {
      userSession: {
        findFirst: vi.fn().mockImplementation(async () => ({ userId: 'user-verified-1' })),
      },
    };
    attempts = {
      consumeRateLimit: vi.fn().mockResolvedValue({
        allowed: true,
        remaining: 119,
        retryAfterSeconds: 0,
      }),
    };
    guard = new RateLimitGuard(
      reflector as unknown as Reflector,
      jwtService as unknown as JwtService,
      prisma as unknown as PrismaService,
      attempts as unknown as LoginAttemptService,
    );
  });

  afterEach(() => {
    if (originalEnabled === undefined) delete process.env.RATE_LIMIT_ENABLED;
    else process.env.RATE_LIMIT_ENABLED = originalEnabled;
    if (originalSecret === undefined) delete process.env.JWT_ACCESS_SECRET;
    else process.env.JWT_ACCESS_SECRET = originalSecret;
  });

  it('normalizes IPv4-mapped IPv6 addresses and rejects blank IPs', () => {
    expect(normalizeClientIp('::ffff:192.0.2.10')).toBe('192.0.2.10');
    expect(normalizeClientIp(' 2001:DB8::1 ')).toBe('2001:db8::1');
    expect(normalizeClientIp('')).toBeNull();
    expect(normalizeClientIp(undefined)).toBeNull();
  });

  it('is disabled by default when RATE_LIMIT_ENABLED is not 1', async () => {
    delete process.env.RATE_LIMIT_ENABLED;
    reflector.getAllAndOverride.mockReturnValue('PUBLIC_READ' satisfies RateLimitPolicy);
    const { context } = makeContext({});
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(attempts.consumeRateLimit).not.toHaveBeenCalled();
  });

  it('bypasses OPTIONS preflight requests without consuming a bucket', async () => {
    reflector.getAllAndOverride.mockReturnValue('PUBLIC_READ' satisfies RateLimitPolicy);
    const { context } = makeContext({ method: 'OPTIONS' });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(attempts.consumeRateLimit).not.toHaveBeenCalled();
  });

  it('exempts health and explicitly exempt endpoints', async () => {
    reflector.getAllAndOverride.mockReturnValue('EXEMPT' satisfies RateLimitPolicy);
    const { context } = makeContext({ method: 'GET' });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(attempts.consumeRateLimit).not.toHaveBeenCalled();
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
      RATE_LIMIT_POLICY_KEY,
      expect.any(Array),
    );
  });

  it('applies 120/min/IP to PUBLIC_READ including POST /compare and HEAD', async () => {
    reflector.getAllAndOverride.mockReturnValue('PUBLIC_READ' satisfies RateLimitPolicy);
    const { context: postCtx } = makeContext({ method: 'POST', ip: '::ffff:203.0.113.5' });
    await expect(guard.canActivate(postCtx)).resolves.toBe(true);
    expect(attempts.consumeRateLimit).toHaveBeenCalledWith(
      'PUBLIC_READ',
      '203.0.113.5',
      RATE_LIMIT_LIMITS.PUBLIC_READ.limit,
      RATE_LIMIT_LIMITS.PUBLIC_READ.windowMs,
    );

    const { context: headCtx } = makeContext({ method: 'HEAD', ip: '2001:DB8::42' });
    await expect(guard.canActivate(headCtx)).resolves.toBe(true);
    expect(attempts.consumeRateLimit).toHaveBeenLastCalledWith(
      'PUBLIC_READ',
      '2001:db8::42',
      120,
      60_000,
    );
  });

  it('returns 429 RATE_LIMITED with Retry-After when limit is exceeded', async () => {
    reflector.getAllAndOverride.mockReturnValue('PUBLIC_READ' satisfies RateLimitPolicy);
    attempts.consumeRateLimit.mockResolvedValue({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 42,
    });
    const { context, setHeader } = makeContext({});
    let thrown: unknown;
    try {
      await guard.canActivate(context);
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(HttpException);
    const ex = thrown as HttpException;
    expect(ex.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(ex.getResponse()).toMatchObject({ code: 'RATE_LIMITED' });
    expect(setHeader).toHaveBeenCalledWith('Retry-After', '42');
  });

  it('fails closed when client IP is missing for PUBLIC_READ', async () => {
    reflector.getAllAndOverride.mockReturnValue('PUBLIC_READ' satisfies RateLimitPolicy);
    const { context } = makeContext({ ip: undefined });
    await expect(guard.canActivate(context)).rejects.toThrow(ServiceUnavailableException);
    expect(attempts.consumeRateLimit).not.toHaveBeenCalled();
  });

  it('keys USER_WRITE by verified JWT sub+active session and ignores body userId', async () => {
    reflector.getAllAndOverride.mockReturnValue('USER_WRITE' satisfies RateLimitPolicy);
    jwtService.verifyAsync.mockResolvedValue({ sub: 'user-verified-1', sid: 'sess-1' });
    prisma.userSession.findFirst.mockResolvedValueOnce({ userId: 'user-verified-1' });
    const { context } = makeContext({
      method: 'POST',
      authorization: 'Bearer valid-token',
      body: { userId: 'spoofed-user-999' },
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(attempts.consumeRateLimit).toHaveBeenCalledWith(
      'USER_WRITE',
      'user-verified-1',
      60,
      60_000,
    );
  });

  it('does not let a revoked session consume the former user write bucket', async () => {
    reflector.getAllAndOverride.mockReturnValue('USER_WRITE' satisfies RateLimitPolicy);
    jwtService.verifyAsync.mockResolvedValue({ sub: 'user-revoked', sid: 'sess-revoked' });
    prisma.userSession.findFirst.mockResolvedValueOnce(null);
    const { context } = makeContext({
      method: 'POST',
      authorization: 'Bearer revoked-but-signed-token',
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(attempts.consumeRateLimit).not.toHaveBeenCalled();
  });

  it('separates authenticated PROTECTED_GET from forged/anonymous/revoked IP buckets', async () => {
    reflector.getAllAndOverride.mockReturnValue('PROTECTED_GET' satisfies RateLimitPolicy);
    jwtService.verifyAsync.mockResolvedValueOnce({ sub: 'user-123', sid: 'sess-123' });
    prisma.userSession.findFirst.mockResolvedValueOnce({ userId: 'user-123' });
    const { context: authCtx } = makeContext({
      method: 'GET',
      authorization: 'Bearer valid-token',
    });
    await expect(guard.canActivate(authCtx)).resolves.toBe(true);
    expect(attempts.consumeRateLimit).toHaveBeenCalledWith(
      'PROTECTED_GET_USER',
      'user-123',
      120,
      60_000,
    );

    jwtService.verifyAsync.mockRejectedValueOnce(new Error('invalid signature'));
    const { context: forgedCtx } = makeContext({
      method: 'GET',
      ip: '198.51.100.7',
      authorization: 'Bearer forged-token',
    });
    await expect(guard.canActivate(forgedCtx)).resolves.toBe(true);
    expect(attempts.consumeRateLimit).toHaveBeenLastCalledWith(
      'PROTECTED_GET_IP',
      '198.51.100.7',
      120,
      60_000,
    );

    jwtService.verifyAsync.mockResolvedValueOnce({ sub: 'user-123' }); // missing sid
    const { context: noSidCtx } = makeContext({
      method: 'GET',
      ip: '198.51.100.8',
      authorization: 'Bearer missing-sid-token',
    });
    await expect(guard.canActivate(noSidCtx)).resolves.toBe(true);
    expect(attempts.consumeRateLimit).toHaveBeenLastCalledWith(
      'PROTECTED_GET_IP',
      '198.51.100.8',
      120,
      60_000,
    );
  });

  it('supports MESSAGE (30/min) and AI (10/min) reusable hooks', async () => {
    jwtService.verifyAsync.mockResolvedValue({ sub: 'user-hook', sid: 'sess-hook' });
    prisma.userSession.findFirst.mockResolvedValue({ userId: 'user-hook' });
    reflector.getAllAndOverride.mockReturnValue('MESSAGE' satisfies RateLimitPolicy);
    const { context: msgCtx } = makeContext({ method: 'POST', authorization: 'Bearer ok' });
    await expect(guard.canActivate(msgCtx)).resolves.toBe(true);
    expect(attempts.consumeRateLimit).toHaveBeenCalledWith('MESSAGE', 'user-hook', 30, 60_000);

    reflector.getAllAndOverride.mockReturnValue('AI' satisfies RateLimitPolicy);
    const { context: aiCtx } = makeContext({ method: 'POST', authorization: 'Bearer ok' });
    await expect(guard.canActivate(aiCtx)).resolves.toBe(true);
    expect(attempts.consumeRateLimit).toHaveBeenLastCalledWith('AI', 'user-hook', 10, 60_000);
  });

  it('propagates persistence failures to fail closed', async () => {
    reflector.getAllAndOverride.mockReturnValue('PUBLIC_READ' satisfies RateLimitPolicy);
    attempts.consumeRateLimit.mockRejectedValue(
      new ServiceUnavailableException({ code: 'RATE_LIMIT_UNAVAILABLE' }),
    );
    const { context } = makeContext({});
    await expect(guard.canActivate(context)).rejects.toThrow(ServiceUnavailableException);
  });
});
