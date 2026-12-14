import {
  BadRequestException,
  ConflictException,
  Injectable,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { randomInt, randomBytes, createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginAttemptService } from './login-attempt.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { ResendOtpDto } from './dto/resend-otp.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { JwtService } from '@nestjs/jwt';
import { LogoutDto } from './dto/logout.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly loginAttemptService: LoginAttemptService,
  ) {}

  private normalizeEmail(email: string) {
    return email.trim().toLowerCase();
  }

  private normalizePhone(phone: string) {
    const value = phone.trim();
    return value.startsWith('+880') ? value : `+88${value}`;
  }

  private maskTarget(target: string, purpose: 'EMAIL' | 'PHONE') {
    if (purpose === 'EMAIL') {
      const [name, domain] = target.split('@');
      return `${name?.slice(0, 2) ?? '**'}***@${domain ?? '***'}`;
    }

    return `******${target.slice(-4)}`;
  }

  async register(dto: RegisterDto) {
    if (
      !dto.ageConfirmed ||
      !dto.acceptedTerms ||
      !dto.acceptedPrivacy
    ) {
      throw new BadRequestException(
        'Age confirmation, Terms and Privacy acceptance are required.',
      );
    }

    const email = this.normalizeEmail(dto.email);
    const phone = this.normalizePhone(dto.phone);
    const passwordHash = await hash(dto.password);

    const emailOtp = randomInt(100000, 1000000).toString();
    const phoneOtp = randomInt(100000, 1000000).toString();

    const [emailCodeHash, phoneCodeHash] = await Promise.all([
      hash(emailOtp),
      hash(phoneOtp),
    ]);

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    try {
      const user = await this.prisma.user.create({
        data: {
          name: dto.name.trim(),
          email,
          phone,
          passwordHash,
          status: 'PENDING_VERIFICATION',
          roles: {
            create: { role: 'CUSTOMER' },
          },
          customerProfile: {
            create: {},
          },
          consents: {
            create: [
              { type: 'AGE_CONFIRMATION', version: '1.0' },
              { type: 'TERMS', version: '1.0' },
              { type: 'PRIVACY', version: '1.0' },
            ],
          },
          verificationCodes: {
            create: [
              {
                purpose: 'EMAIL',
                target: email,
                codeHash: emailCodeHash,
                expiresAt,
              },
              {
                purpose: 'PHONE',
                target: phone,
                codeHash: phoneCodeHash,
                expiresAt,
              },
            ],
          },
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
          createdAt: true,
        },
      });

      if (process.env.NODE_ENV !== 'production') {
        console.info(
          `[DEV OTP] EMAIL (${this.maskTarget(email, 'EMAIL')}): ${emailOtp}`,
        );
        console.info(
          `[DEV OTP] PHONE (${this.maskTarget(phone, 'PHONE')}): ${phoneOtp}`,
        );
      }

      return {
        message: 'Registration successful. Please verify your email and phone.',
        user,
      };
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An account with this email or phone number already exists.',
        );
      }

      console.error('[REGISTER ERROR]', error);
      throw error;
    }
  }

  async resendOtp(dto: ResendOtpDto) {
    const purpose = dto.purpose;
    const target =
      purpose === 'EMAIL'
        ? this.normalizeEmail(dto.target)
        : this.normalizePhone(dto.target);

    const user = await this.prisma.user.findFirst({
      where:
        purpose === 'EMAIL'
          ? { email: target }
          : { phone: target },
      select: {
        id: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
      },
    });

    if (!user) {
      throw new BadRequestException(
        'Unable to resend OTP. Check the supplied details.',
      );
    }

    const verified =
      purpose === 'EMAIL'
        ? user.emailVerifiedAt
        : user.phoneVerifiedAt;

    if (verified) {
      throw new BadRequestException(
        'This verification method is already verified.',
      );
    }

    const now = new Date();

    const latest = await this.prisma.verificationCode.findFirst({
      where: {
        userId: user.id,
        purpose,
        target,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (
      latest &&
      now.getTime() - latest.createdAt.getTime() < 60 * 1000
    ) {
      throw new HttpException('Please wait 60 seconds before requesting another OTP.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const otp = randomInt(100000, 1000000).toString();
    const codeHash = await hash(otp);
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      await tx.verificationCode.updateMany({
        where: {
          userId: user.id,
          purpose,
          target,
          consumedAt: null,
        },
        data: {
          consumedAt: now,
        },
      });

      await tx.verificationCode.create({
        data: {
          userId: user.id,
          purpose,
          target,
          codeHash,
          expiresAt,
        },
      });
    });

    if (process.env.NODE_ENV !== 'production') {
      console.info(
        `[DEV OTP] ${purpose} (${this.maskTarget(target, purpose)}): ${otp}`,
      );
    }

    return {
      message: `A new ${purpose === 'EMAIL' ? 'email' : 'phone'} verification OTP has been generated.`,
      expiresInSeconds: 300,
      retryAfterSeconds: 60,
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const purpose = dto.purpose;
    const target =
      purpose === 'EMAIL'
        ? this.normalizeEmail(dto.target)
        : this.normalizePhone(dto.target);

    const now = new Date();

    const record = await this.prisma.verificationCode.findFirst({
      where: {
        purpose,
        target,
        consumedAt: null,
        expiresAt: {
          gt: now,
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (!record || record.attempts >= 5) {
      throw new BadRequestException('Invalid or expired OTP.');
    }

    const isValid = await verify(record.codeHash, dto.code);

    if (!isValid) {
      const result = await this.prisma.verificationCode.updateMany({
        where: {
          id: record.id,
          attempts: record.attempts,
          consumedAt: null,
        },
        data: {
          attempts: {
            increment: 1,
          },
          ...(record.attempts >= 4 ? { consumedAt: now } : {}),
        },
      });

      if (result.count !== 1) {
        throw new BadRequestException(
          'OTP verification failed. Please try again.',
        );
      }

      throw new BadRequestException(
        record.attempts >= 4
          ? 'Too many incorrect attempts. Please request a new OTP.'
          : 'Incorrect OTP.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const consumed = await tx.verificationCode.updateMany({
        where: {
          id: record.id,
          attempts: record.attempts,
          consumedAt: null,
          expiresAt: {
            gt: now,
          },
        },
        data: {
          consumedAt: now,
        },
      });

      if (consumed.count !== 1) {
        throw new BadRequestException(
          'OTP is invalid or has already been used.',
        );
      }

      const user = await tx.user.findUnique({
        where: {
          id: record.userId,
        },
        select: {
          emailVerifiedAt: true,
          phoneVerifiedAt: true,
        },
      });

      if (!user) {
        throw new BadRequestException('Account not found.');
      }

      const emailVerifiedAt =
        purpose === 'EMAIL' ? now : user.emailVerifiedAt;

      const phoneVerifiedAt =
        purpose === 'PHONE' ? now : user.phoneVerifiedAt;

      const fullyVerified = Boolean(emailVerifiedAt && phoneVerifiedAt);

      await tx.user.update({
        where: {
          id: record.userId,
        },
        data: {
          ...(purpose === 'EMAIL' ? { emailVerifiedAt: now } : {}),
          ...(purpose === 'PHONE' ? { phoneVerifiedAt: now } : {}),
          ...(fullyVerified ? { status: 'ACTIVE' } : {}),
        },
      });

      return {
        message: fullyVerified
          ? 'Email and phone verified. Your account is now active.'
          : `${purpose === 'EMAIL' ? 'Email' : 'Phone'} verified successfully. Please verify the other one.`,
        verified: purpose,
        accountActive: fullyVerified,
      };
    });
  }
  async login(
    dto: LoginDto,
    metadata?: { userAgent?: string; ipAddress?: string },
  ) {
    const identifier = dto.identifier.trim();
    const isEmail = identifier.includes('@');

    const normalized = isEmail
      ? this.normalizeEmail(identifier)
      : this.normalizePhone(identifier);

    const ipAddress = metadata?.ipAddress?.trim();

    const invalidCredentials =
      'Invalid email/phone or password.';

    // Check IP lockout first.
    if (
      ipAddress &&
      await this.loginAttemptService.isBlocked('IP', ipAddress)
    ) {
      throw new UnauthorizedException(invalidCredentials);
    }

    // Check account lockout.
    if (
      await this.loginAttemptService.isBlocked(
        'ACCOUNT',
        normalized,
      )
    ) {
      throw new UnauthorizedException(invalidCredentials);
    }

    const user = await this.prisma.user.findFirst({
      where: isEmail
        ? { email: normalized }
        : { phone: normalized },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        passwordHash: true,
        status: true,
        roles: {
          select: { role: true },
        },
      },
    });

    const passwordValid = user
      ? await verify(user.passwordHash, dto.password)
      : false;

    if (!user || !passwordValid) {
      await this.loginAttemptService.recordFailure(
        'ACCOUNT',
        normalized,
      );

      if (ipAddress) {
        await this.loginAttemptService.recordFailure(
          'IP',
          ipAddress,
        );
      }

      throw new UnauthorizedException(invalidCredentials);
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException(
        'Please verify your email and phone before logging in.',
      );
    }

    const accessSecret = process.env.JWT_ACCESS_SECRET;
    const refreshSecret = process.env.JWT_REFRESH_SECRET;

    if (!accessSecret || !refreshSecret) {
      throw new Error('JWT secrets are not configured.');
    }

    const refreshToken = randomBytes(48).toString('base64url');

    const refreshTokenHash = createHash('sha256')
      .update(refreshToken)
      .digest('hex');

    const refreshTtl = Number(
      process.env.JWT_REFRESH_TTL ?? 604800,
    );
    const accessTtl = Number(
      process.env.JWT_ACCESS_TTL ?? 900,
    );

    if (
      !Number.isInteger(refreshTtl) ||
      refreshTtl <= 0 ||
      !Number.isInteger(accessTtl) ||
      accessTtl <= 0
    ) {
      throw new Error('JWT token expiry configuration is invalid.');
    }

    const expiresAt = new Date(
      Date.now() + refreshTtl * 1000,
    );

    const session = await this.prisma.userSession.create({
      data: {
        userId: user.id,
        refreshTokenHash,
        userAgent: metadata?.userAgent,
        ipAddress,
        expiresAt,
      },
    });

    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        sid: session.id,
        roles: user.roles.map((item) => item.role),
      },
      {
        secret: accessSecret,
        expiresIn: accessTtl,
      },
    );

    // Clear account failures after successful authentication.
    await this.loginAttemptService.recordSuccess(
      'ACCOUNT',
      normalized,
    );

    return {
      message: 'Login successful.',
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: accessTtl,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        roles: user.roles.map((item) => item.role),
      },
    };
  }
  async refresh(dto: RefreshTokenDto) {
    const oldHash = createHash('sha256')
      .update(dto.refreshToken)
      .digest('hex');

    const session = await this.prisma.userSession.findFirst({
      where: {
        refreshTokenHash: oldHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        user: { status: 'ACTIVE' },
      },
      select: {
        id: true,
        userId: true,
        user: {
          select: {
            roles: { select: { role: true } },
          },
        },
      },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    const refreshTtl = Number(process.env.JWT_REFRESH_TTL ?? 604800);
    const accessTtl = Number(process.env.JWT_ACCESS_TTL ?? 900);
    const accessSecret = process.env.JWT_ACCESS_SECRET;

    if (
      !accessSecret ||
      !Number.isInteger(refreshTtl) ||
      refreshTtl <= 0 ||
      !Number.isInteger(accessTtl) ||
      accessTtl <= 0
    ) {
      throw new Error('Token configuration is invalid.');
    }

    const newRefreshToken = randomBytes(48).toString('base64url');
    const newHash = createHash('sha256')
      .update(newRefreshToken)
      .digest('hex');

    const now = new Date();

    const updated = await this.prisma.userSession.updateMany({
      where: {
        id: session.id,
        refreshTokenHash: oldHash,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        refreshTokenHash: newHash,
        expiresAt: new Date(now.getTime() + refreshTtl * 1000),
        lastUsedAt: now,
      },
    });

    if (updated.count !== 1) {
      throw new UnauthorizedException('Refresh token already used.');
    }

    const roles = session.user.roles.map((item) => item.role);

    const accessToken = await this.jwtService.signAsync(
      { sub: session.userId, sid: session.id, roles },
      { secret: accessSecret, expiresIn: accessTtl },
    );

    return {
      message: 'Token refreshed successfully.',
      accessToken,
      refreshToken: newRefreshToken,
      tokenType: 'Bearer',
      expiresIn: accessTtl,
    };
  }
  async logout(dto: LogoutDto) {
    const refreshTokenHash = createHash('sha256')
      .update(dto.refreshToken)
      .digest('hex');

    await this.prisma.userSession.updateMany({
      where: {
        refreshTokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return { message: 'Logout successful. Session revoked.' };
  }
}







