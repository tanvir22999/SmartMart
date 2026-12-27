import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { hash } from '@node-rs/argon2';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from './auth.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginAttemptService } from './login-attempt.service.js';
import { EmailOtpService } from './email-otp.service.js';

describe('AuthService login security and email OTP', () => {
  let service: AuthService;
  let prisma: any;
  let jwtService: any;
  let loginAttempts: any;
  let emailOtpService: any;
  let passwordHash: string;
  let transaction: any;

  const user = {
    id: 'user-123',
    name: 'Test Customer',
    email: 'customer@example.com',
    phone: '+8801712345678',
    passwordHash: '',
    status: 'ACTIVE',
    roles: [{ role: 'CUSTOMER' }],
  };

  beforeEach(async () => {
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-only';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-only';
    passwordHash = await hash('CorrectPassword123!');

    transaction = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      verificationCode: {
        findFirst: vi.fn().mockResolvedValue(null),
        count: vi.fn().mockResolvedValue(0),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        create: vi.fn().mockResolvedValue({}),
        update: vi.fn(),
      },
      user: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
    };

    prisma = {
      user: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        create: vi.fn(),
      },
      userSession: {
        create: vi.fn().mockResolvedValue({ id: 'session-123' }),
        findFirst: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      verificationCode: {
        findFirst: vi.fn().mockResolvedValue(null),
        update: vi.fn(),
        updateMany: vi.fn(),
        create: vi.fn(),
      },
      $transaction: vi.fn(async (callback) => callback(transaction)),
    };

    jwtService = {
      signAsync: vi.fn().mockResolvedValue('test-access-token'),
      verifyAsync: vi.fn(),
    };

    loginAttempts = {
      isBlocked: vi.fn().mockResolvedValue(false),
      getBlockStatus: vi.fn().mockResolvedValue({ blocked: false, retryAfterSeconds: 0 }),
      recordFailure: vi.fn().mockResolvedValue(undefined),
      recordSuccess: vi.fn().mockResolvedValue(undefined),
    };

    emailOtpService = {
      sendOtpEmail: vi.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: JwtService,
          useValue: jwtService,
        },
        {
          provide: LoginAttemptService,
          useValue: loginAttempts,
        },
        {
          provide: EmailOtpService,
          useValue: emailOtpService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);

    prisma.user.findFirst.mockResolvedValue({
      ...user,
      passwordHash,
    });
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('rejects common passwords before creating an account', async () => {
    await expect(service.register({
      name: 'Test Customer',
      email: 'customer@example.com',
      phone: '+8801712345678',
      password: 'Password123',
      ageConfirmed: true,
      acceptedTerms: true,
      acceptedPrivacy: true,
    })).rejects.toThrow('Choose a password that is not commonly used.');

    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(emailOtpService.sendOtpEmail).not.toHaveBeenCalled();
  });

  it('should record account and IP failures for an incorrect password', async () => {
    await expect(
      service.login(
        {
          identifier: 'customer@example.com',
          password: 'WrongPassword123!',
        },
        { ipAddress: '127.0.0.1' },
      ),
    ).rejects.toThrow('Invalid email/phone or password.');

    expect(loginAttempts.recordFailure).toHaveBeenCalledWith(
      'ACCOUNT',
      'customer@example.com',
    );

    expect(loginAttempts.recordFailure).toHaveBeenCalledWith(
      'IP',
      '127.0.0.1',
    );

    expect(prisma.userSession.create).not.toHaveBeenCalled();
  });

  it('should reject a blocked account with 423 ACCOUNT_LOCKED and Retry-After before checking its password', async () => {
    loginAttempts.getBlockStatus.mockImplementation(
      async (scope: string) =>
        scope === 'ACCOUNT'
          ? { blocked: true, retryAfterSeconds: 300 }
          : { blocked: false, retryAfterSeconds: 0 },
    );
    const onRetryAfter = vi.fn();

    await expect(
      service.login(
        {
          identifier: 'customer@example.com',
          password: 'CorrectPassword123!',
        },
        { onRetryAfter },
      ),
    ).rejects.toMatchObject({
      status: 423,
      response: { code: 'ACCOUNT_LOCKED' },
    });

    expect(onRetryAfter).toHaveBeenCalledWith(300);
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
    expect(prisma.userSession.create).not.toHaveBeenCalled();
  });

  it('should reject a blocked IP with 429 RATE_LIMITED and Retry-After before checking credentials', async () => {
    loginAttempts.getBlockStatus.mockImplementation(
      async (scope: string) =>
        scope === 'IP'
          ? { blocked: true, retryAfterSeconds: 120 }
          : { blocked: false, retryAfterSeconds: 0 },
    );
    const onRetryAfter = vi.fn();

    await expect(
      service.login(
        {
          identifier: 'customer@example.com',
          password: 'CorrectPassword123!',
        },
        { ipAddress: '127.0.0.1', onRetryAfter },
      ),
    ).rejects.toMatchObject({
      status: 429,
      response: { code: 'RATE_LIMITED' },
    });

    expect(onRetryAfter).toHaveBeenCalledWith(120);
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
    expect(prisma.userSession.create).not.toHaveBeenCalled();
  });

  it('should create a session and clear account failures after successful login', async () => {
    const result = await service.login(
      {
        identifier: 'customer@example.com',
        password: 'CorrectPassword123!',
      },
      {
        ipAddress: '127.0.0.1',
        userAgent: 'SmartMart test',
      },
    );

    expect(prisma.userSession.create).toHaveBeenCalled();
    expect(jwtService.signAsync).toHaveBeenCalled();

    expect(loginAttempts.recordSuccess).toHaveBeenCalledWith(
      'ACCOUNT',
      'customer@example.com',
    );
    expect(loginAttempts.recordSuccess).not.toHaveBeenCalledWith(
      'IP',
      expect.anything(),
    );

    expect(result.message).toBe('Login successful.');
    expect(result.accessToken).toBe('test-access-token');
  });

  it('shares the 5/hour SMS OTP cap across PHONE and PHONE_CHANGE for the same normalized phone', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: user.id,
      name: user.name,
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: null,
      pendingEmail: null,
      pendingPhone: '+8801712345678',
    });
    transaction.verificationCode.findFirst.mockResolvedValue(null);
    transaction.verificationCode.count.mockResolvedValue(5);
    const onRetryAfter = vi.fn();

    await expect(
      service.resendOtp(
        { purpose: 'PHONE_CHANGE', target: '01712345678' },
        { onRetryAfter },
      ),
    ).rejects.toMatchObject({
      status: 429,
      response: { code: 'RATE_LIMITED' },
    });

    expect(transaction.verificationCode.count).toHaveBeenCalledWith({
      where: {
        purpose: { in: ['PHONE', 'PHONE_CHANGE'] },
        target: '+8801712345678',
        createdAt: { gte: expect.any(Date) },
      },
    });
    expect(onRetryAfter).toHaveBeenCalledWith(3600);
  });

  it('returns 410 CODE_EXPIRED when verifying an expired OTP', async () => {
    prisma.verificationCode.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        attempts: 0,
        consumedAt: null,
        expiresAt: new Date(Date.now() - 10_000),
      });

    await expect(
      service.verifyOtp({
        purpose: 'EMAIL',
        target: 'customer@example.com',
        code: '123456',
      }),
    ).rejects.toMatchObject({
      status: 410,
      response: { code: 'CODE_EXPIRED' },
    });
  });

  it('returns 429 RATE_LIMITED when OTP verification attempts are exhausted', async () => {
    prisma.verificationCode.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        attempts: 5,
        consumedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
      });

    await expect(
      service.verifyOtp({
        purpose: 'EMAIL',
        target: 'customer@example.com',
        code: '123456',
      }),
    ).rejects.toMatchObject({
      status: 429,
      response: { code: 'RATE_LIMITED' },
    });
  });

  it('normalizes pendingEmail before checking EMAIL_CHANGE verification', async () => {
    prisma.verificationCode.findFirst.mockResolvedValue({
      id: 'code-1',
      userId: user.id,
      purpose: 'EMAIL_CHANGE',
      target: 'new@example.com',
      codeHash: passwordHash,
      attempts: 0,
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });
    const codeHash = await hash('123456');
    prisma.verificationCode.findFirst.mockResolvedValue({
      id: 'code-1',
      userId: user.id,
      purpose: 'EMAIL_CHANGE',
      target: 'new@example.com',
      codeHash,
      attempts: 0,
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });
    transaction.verificationCode.updateMany.mockResolvedValue({ count: 1 });
    transaction.user.findUnique.mockResolvedValue({
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: null,
      pendingEmail: '  New@Example.COM  ',
      pendingPhone: null,
      status: 'ACTIVE',
    });

    await expect(
      service.verifyOtp({
        purpose: 'EMAIL_CHANGE',
        target: 'new@example.com',
        code: '123456',
      }),
    ).resolves.toEqual({ message: 'Email updated and verified successfully.' });
  });

  it('revokes the session when a previously rotated refresh token is reused', async () => {
    prisma.userSession.findFirst.mockResolvedValue({
      id: 'session-123',
      userId: 'user-123',
      user: { roles: [{ role: 'CUSTOMER' }] },
    });
    prisma.userSession.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    jwtService.verifyAsync.mockResolvedValue({
      sub: 'user-123',
      sid: 'session-123',
      jti: 'previous-refresh-token-id',
      type: 'refresh',
    });

    await expect(service.refresh({ refreshToken: 'replayed-refresh-token' }))
      .rejects.toThrow('Refresh token is invalid, expired, or already used.');

    expect(prisma.userSession.updateMany).toHaveBeenNthCalledWith(2, {
      where: {
        id: 'session-123',
        userId: 'user-123',
        revokedAt: null,
      },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('activates a customer after email verification when SMS is unavailable', async () => {
    prisma.verificationCode.findFirst.mockResolvedValue({
      id: 'email-code-1',
      userId: 'user-123',
      codeHash: await hash('123456'),
      attempts: 0,
    });
    transaction.user.findUnique.mockResolvedValue({
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
      status: 'PENDING_VERIFICATION',
    });

    await service.verifyOtp({
      purpose: 'EMAIL',
      target: 'customer@example.com',
      code: '123456',
    });

    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: 'user-123' },
      data: {
        emailVerifiedAt: expect.any(Date),
        status: 'ACTIVE',
      },
    });
  });

  it('does not activate an account from phone verification before email verification', async () => {
    prisma.verificationCode.findFirst.mockResolvedValue({
      id: 'phone-code-1',
      userId: 'user-123',
      codeHash: await hash('654321'),
      attempts: 0,
    });
    transaction.user.findUnique.mockResolvedValue({
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
      status: 'PENDING_VERIFICATION',
    });

    await service.verifyOtp({
      purpose: 'PHONE',
      target: '+8801712345678',
      code: '654321',
    });

    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: 'user-123' },
      data: { phoneVerifiedAt: expect.any(Date) },
    });
  });

  it('revokes only the user session represented by a valid refresh token on logout', async () => {
    jwtService.verifyAsync.mockResolvedValue({
      sub: 'user-123',
      sid: 'session-123',
      jti: 'refresh-token-id',
      type: 'refresh',
    });

    await service.logout({ refreshToken: 'valid-refresh-token' });

    expect(prisma.userSession.updateMany).toHaveBeenCalledWith({
      where: { id: 'session-123', userId: 'user-123', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('does not revoke a session for a non-refresh token payload on logout', async () => {
    jwtService.verifyAsync.mockResolvedValue({
      sub: 'user-123',
      sid: 'session-123',
      type: 'access',
    });

    await service.logout({ refreshToken: 'wrong-token-type' });

    expect(prisma.userSession.updateMany).not.toHaveBeenCalled();
  });

  it('should not count an unverified account as a wrong password', async () => {
    prisma.user.findFirst.mockResolvedValue({
      ...user,
      passwordHash,
      status: 'PENDING_VERIFICATION',
    });

    await expect(
      service.login({
        identifier: 'customer@example.com',
        password: 'CorrectPassword123!',
      }),
    ).rejects.toThrow(
      'Please verify your email before logging in.',
    );

    expect(loginAttempts.recordFailure).not.toHaveBeenCalled();
    expect(prisma.userSession.create).not.toHaveBeenCalled();
  });

  it('should send a 6-digit email OTP during registration', async () => {
    prisma.user.create.mockResolvedValue({
      id: 'user-123',
      name: 'Test Customer',
      email: 'customer@example.com',
      phone: '+8801712345678',
      status: 'PENDING_VERIFICATION',
      createdAt: new Date(),
    });

    const result = await service.register({
      name: 'Test Customer',
      email: 'Customer@Example.com',
      phone: '+8801712345678',
      password: 'CorrectPassword123!',
      ageConfirmed: true,
      acceptedTerms: true,
      acceptedPrivacy: true,
    });

    expect(emailOtpService.sendOtpEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'customer@example.com',
        name: 'Test Customer',
        otp: expect.stringMatching(/^\d{6}$/),
        expiresInMinutes: 5,
      }),
    );
    expect(result.message).toBe(
      'Registration successful. Verify your email to sign in; verify your phone before placing an order.',
    );
  });

  it('serializes OTP resends and enforces the per-contact hourly request cap', async () => {
    const phone = '+8801712345678';
    prisma.user.findFirst.mockResolvedValue({
      id: 'user-123',
      name: 'Test Customer',
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
    });
    transaction.verificationCode.count.mockResolvedValue(5);

    await expect(service.resendOtp({
      purpose: 'PHONE',
      target: phone,
    })).rejects.toThrow('The OTP request limit has been reached. Try again later.');

    expect(transaction.$queryRaw).toHaveBeenCalled();
    expect(transaction.verificationCode.count).toHaveBeenCalledWith({
      where: {
        purpose: { in: ['PHONE', 'PHONE_CHANGE'] },
        target: phone,
        createdAt: { gte: expect.any(Date) },
      },
    });
    expect(transaction.verificationCode.create).not.toHaveBeenCalled();
  });

  it('reports failed email delivery when an OTP resend cannot be delivered', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'user-123',
      name: 'Test Customer',
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
    });
    transaction.verificationCode.count.mockResolvedValue(0);
    transaction.verificationCode.findFirst.mockResolvedValue(null);
    emailOtpService.sendOtpEmail.mockResolvedValue(false);

    const result = await service.resendOtp({
      purpose: 'EMAIL',
      target: 'customer@example.com',
    });

    expect(result.deliveryStatus).toBe('FAILED');
  });

  it('enforces the 60-second OTP resend cooldown', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'user-123',
      name: 'Test Customer',
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
    });
    transaction.verificationCode.findFirst.mockResolvedValue({
      createdAt: new Date(Date.now() - 30_000),
    });

    await expect(service.resendOtp({
      purpose: 'EMAIL',
      target: 'customer@example.com',
    })).rejects.toThrow('Please wait 60 seconds before requesting another OTP.');

    expect(transaction.verificationCode.create).not.toHaveBeenCalled();
  });

  it('reports failed email delivery without pretending the OTP was sent', async () => {
    prisma.user.create.mockResolvedValue({
      id: 'user-123',
      name: 'Test Customer',
      email: 'customer@example.com',
      phone: '+8801712345678',
      status: 'PENDING_VERIFICATION',
      createdAt: new Date(),
    });
    emailOtpService.sendOtpEmail.mockResolvedValue(false);

    const result = await service.register({
      name: 'Test Customer',
      email: 'customer@example.com',
      phone: '+8801712345678',
      password: 'CorrectPassword123!',
      ageConfirmed: true,
      acceptedTerms: true,
      acceptedPrivacy: true,
    });

    expect(result.emailDeliveryStatus).toBe('FAILED');
    expect(result.phoneDeliveryStatus).toBe(
      process.env.NODE_ENV === 'production' ? 'NOT_CONFIGURED' : 'DEV_LOG_ONLY',
    );
  });

  it('should send a new email OTP when resending for unverified email', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'user-123',
      name: 'Test Customer',
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
    });

    const result = await service.resendOtp({
      purpose: 'EMAIL',
      target: 'customer@example.com',
    });

    expect(emailOtpService.sendOtpEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'customer@example.com',
        name: 'Test Customer',
        otp: expect.stringMatching(/^\d{6}$/),
        expiresInMinutes: 5,
      }),
    );
    expect(result.expiresInSeconds).toBe(300);
    expect(result.retryAfterSeconds).toBe(60);
  });
  it('resends OTP to a pending email change even though the current email is verified', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'user-123',
      name: 'Test Customer',
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: null,
      pendingEmail: 'new@example.com',
      pendingPhone: null,
    });

    const result = await service.resendOtp({
      purpose: 'EMAIL_CHANGE',
      target: 'New@Example.com',
    });

    expect(prisma.user.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { pendingEmail: 'new@example.com' },
    }));
    expect(emailOtpService.sendOtpEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'new@example.com', otp: expect.stringMatching(/^[0-9]{6}$/) }),
    );
    expect(result.deliveryStatus).toBe('SENT');
  });

  it('replaces the current email only after the pending email OTP is valid', async () => {
    prisma.verificationCode.findFirst.mockResolvedValue({
      id: 'email-change-code',
      userId: 'user-123',
      codeHash: await hash('123456'),
      attempts: 0,
    });
    transaction.user.findUnique.mockResolvedValue({
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: null,
      pendingEmail: 'new@example.com',
      pendingPhone: null,
      status: 'ACTIVE',
    });

    const result = await service.verifyOtp({
      purpose: 'EMAIL_CHANGE',
      target: 'New@Example.com',
      code: '123456',
    });

    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: 'user-123' },
      data: {
        email: 'new@example.com',
        pendingEmail: null,
        emailVerifiedAt: expect.any(Date),
      },
    });
    expect(result.message).toContain('Email updated and verified');
  });

  it('does not apply an old contact-change OTP after a different address is pending', async () => {
    prisma.verificationCode.findFirst.mockResolvedValue({
      id: 'stale-email-change-code',
      userId: 'user-123',
      codeHash: await hash('123456'),
      attempts: 0,
    });
    transaction.user.findUnique.mockResolvedValue({
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: null,
      pendingEmail: 'another@example.com',
      pendingPhone: null,
      status: 'ACTIVE',
    });

    await expect(service.verifyOtp({
      purpose: 'EMAIL_CHANGE',
      target: 'old-pending@example.com',
      code: '123456',
    })).rejects.toThrow('This email change is no longer pending.');

    expect(transaction.user.update).not.toHaveBeenCalled();
  });

});
