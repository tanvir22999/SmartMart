import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { hash } from '@node-rs/argon2';
import { vi } from 'vitest';

import { AuthService } from './auth.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginAttemptService } from './login-attempt.service.js';

describe('AuthService login security', () => {
  let service: AuthService;
  let prisma: any;
  let jwtService: any;
  let loginAttempts: any;
  let passwordHash: string;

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

    prisma = {
      user: {
        findFirst: vi.fn(),
      },
      userSession: {
        create: vi.fn().mockResolvedValue({
          id: 'session-123',
        }),
      },
    };

    jwtService = {
      signAsync: vi.fn().mockResolvedValue('test-access-token'),
    };

    loginAttempts = {
      isBlocked: vi.fn().mockResolvedValue(false),
      recordFailure: vi.fn().mockResolvedValue(undefined),
      recordSuccess: vi.fn().mockResolvedValue(undefined),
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

  it('should reject a blocked account before checking its password', async () => {
    loginAttempts.isBlocked.mockImplementation(
      async (scope: string) => scope === 'ACCOUNT',
    );

    await expect(
      service.login({
        identifier: 'customer@example.com',
        password: 'CorrectPassword123!',
      }),
    ).rejects.toThrow('Invalid email/phone or password.');

    expect(prisma.user.findFirst).not.toHaveBeenCalled();
    expect(prisma.userSession.create).not.toHaveBeenCalled();
  });

  it('should reject a blocked IP before checking credentials', async () => {
    loginAttempts.isBlocked.mockImplementation(
      async (scope: string) => scope === 'IP',
    );

    await expect(
      service.login(
        {
          identifier: 'customer@example.com',
          password: 'CorrectPassword123!',
        },
        { ipAddress: '127.0.0.1' },
      ),
    ).rejects.toThrow('Invalid email/phone or password.');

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

    expect(result.message).toBe('Login successful.');
    expect(result.accessToken).toBe('test-access-token');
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
      'Please verify your email and phone before logging in.',
    );

    expect(loginAttempts.recordFailure).not.toHaveBeenCalled();
    expect(prisma.userSession.create).not.toHaveBeenCalled();
  });
});

