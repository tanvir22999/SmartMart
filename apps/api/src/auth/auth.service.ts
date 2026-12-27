import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { randomInt, randomBytes, randomUUID, createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginAttemptService } from './login-attempt.service.js';
import { EmailOtpService } from './email-otp.service.js';
import { normalizePhone } from '../common/phone.js';
import { RegisterDto } from './dto/register.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { ResendOtpDto } from './dto/resend-otp.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { JwtService } from '@nestjs/jwt';
import { LogoutDto } from './dto/logout.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { accessLifetimeSeconds, refreshLifetimeMs, refreshLifetimeSeconds } from './refresh-cookie.js';
import { isCommonPassword } from './password-policy.js';

type LoginMeta = {
  userAgent?: string;
  ipAddress?: string;
  onRetryAfter?: (seconds: number) => void;
};

type OtpMeta = {
  onRetryAfter?: (seconds: number) => void;
};

type RefreshPayload = {
  sub: string;
  sid: string;
  jti?: string;
  type?: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly loginAttemptService: LoginAttemptService,
    private readonly emailOtpService: EmailOtpService,
  ) {}

  private normalizeEmail(email: string) {
    return email.trim().toLowerCase();
  }

  private maskTarget(target: string, purpose: 'EMAIL' | 'PHONE') {
    if (purpose === 'EMAIL') {
      const parts = target.split('@');
      const name = parts[0] ?? '';
      const domain = parts[1] ?? '***';
      const prefix = name.slice(0, 2) || '**';
      return `${prefix}***@${domain}`;
    }

    return `******${target.slice(-4)}`;
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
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

    if (isCommonPassword(dto.password)) {
      throw new BadRequestException('Choose a password that is not commonly used.');
    }

    const email = this.normalizeEmail(dto.email);
    const phone = normalizePhone(dto.phone);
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

      const emailSent = await this.emailOtpService.sendOtpEmail({
        to: email,
        name: user.name,
        otp: emailOtp,
        expiresInMinutes: 5,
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
        message: 'Registration successful. Verify your email to sign in; verify your phone before placing an order.',
        emailDeliveryStatus: emailSent ? 'SENT' : 'FAILED',
        phoneDeliveryStatus: process.env.NODE_ENV === 'production' ? 'NOT_CONFIGURED' : 'DEV_LOG_ONLY',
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

  async resendOtp(dto: ResendOtpDto, meta: OtpMeta = {}) {
    const purpose = dto.purpose;
    const isEmail = purpose === 'EMAIL' || purpose === 'EMAIL_CHANGE';
    const isContactChange = purpose === 'EMAIL_CHANGE' || purpose === 'PHONE_CHANGE';
    const target = isEmail
      ? this.normalizeEmail(dto.target)
      : normalizePhone(dto.target);

    const user = await this.prisma.user.findFirst({
      where: purpose === 'EMAIL'
        ? { email: target }
        : purpose === 'PHONE'
          ? { phone: target }
          : purpose === 'EMAIL_CHANGE'
            ? { pendingEmail: target }
            : { pendingPhone: target },
      select: {
        id: true,
        name: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        pendingEmail: true,
        pendingPhone: true,
      },
    });

    if (!user) {
      throw new BadRequestException(
        'Unable to resend OTP. Check the supplied details.',
      );
    }

    const verified = !isContactChange
      ? (purpose === 'EMAIL' ? user.emailVerifiedAt : user.phoneVerifiedAt)
      : null;

    if (verified) {
      throw new BadRequestException(
        'This verification method is already verified.',
      );
    }

    const now = new Date();
    const otp = randomInt(100000, 1000000).toString();
    const codeHash = await hash(otp);
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      // Serialize resend attempts per account so parallel requests cannot
      // bypass the 60-second cooldown or the SRS five-per-hour limit.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${user.id}::uuid FOR UPDATE`;

      const latest = await tx.verificationCode.findFirst({
        where: isEmail
          ? { userId: user.id, purpose, target }
          : { userId: user.id, purpose: { in: ['PHONE', 'PHONE_CHANGE'] }, target },
        orderBy: { createdAt: 'desc' },
      });
      if (latest && now.getTime() - latest.createdAt.getTime() < 60 * 1000) {
        const retryAfter = Math.max(
          1,
          Math.ceil((60 * 1000 - (now.getTime() - latest.createdAt.getTime())) / 1000),
        );
        meta.onRetryAfter?.(retryAfter);
        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            code: 'RATE_LIMITED',
            message: 'Please wait 60 seconds before requesting another OTP.',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      // SRS §12.10: cap SMS OTP sends at 5 per hour per normalized phone across
      // ALL SMS purposes (PHONE and PHONE_CHANGE). Registration OTP is included.
      // Email OTPs are NOT counted against the SMS phone bucket.
      const hourCutoff = new Date(now.getTime() - 60 * 60 * 1000);
      const rateWhere = isEmail
        ? { purpose, target, createdAt: { gte: hourCutoff } }
        : {
            purpose: { in: ['PHONE' as const, 'PHONE_CHANGE' as const] },
            target,
            createdAt: { gte: hourCutoff },
          };
      const recentCount = await tx.verificationCode.count({ where: rateWhere });
      if (recentCount >= 5) {
        const oldest = await tx.verificationCode.findFirst({
          where: rateWhere,
          orderBy: { createdAt: 'asc' },
          select: { createdAt: true },
        });
        const retryAfter = oldest
          ? Math.max(
              1,
              Math.ceil((oldest.createdAt.getTime() + 60 * 60 * 1000 - now.getTime()) / 1000),
            )
          : 3600;
        meta.onRetryAfter?.(retryAfter);
        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            code: 'RATE_LIMITED',
            message: 'The OTP request limit has been reached. Try again later.',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      await tx.verificationCode.updateMany({
        where: { userId: user.id, purpose, target, consumedAt: null },
        data: { consumedAt: now },
      });

      await tx.verificationCode.create({
        data: { userId: user.id, purpose, target, codeHash, expiresAt },
      });
    });

    let deliveryStatus: 'SENT' | 'FAILED' | 'NOT_CONFIGURED' | 'DEV_LOG_ONLY';
    if (isEmail) {
      const sent = await this.emailOtpService.sendOtpEmail({
        to: target,
        name: user.name,
        otp,
        expiresInMinutes: 5,
      });
      deliveryStatus = sent ? 'SENT' : 'FAILED';
    } else {
      deliveryStatus = process.env.NODE_ENV === 'production' ? 'NOT_CONFIGURED' : 'DEV_LOG_ONLY';
    }

    if (process.env.NODE_ENV !== 'production') {
      console.info(
        `[DEV OTP] ${purpose} (${this.maskTarget(target, isEmail ? 'EMAIL' : 'PHONE')}): ${otp}`,
      );
    }

    return {
      message: `A new ${isEmail ? 'email' : 'phone'} verification OTP has been generated.`,
      deliveryStatus,
      expiresInSeconds: 300,
      retryAfterSeconds: 60,
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const purpose = dto.purpose;
    const isEmail = purpose === 'EMAIL' || purpose === 'EMAIL_CHANGE';
    const isContactChange = purpose === 'EMAIL_CHANGE' || purpose === 'PHONE_CHANGE';
    const target = isEmail
      ? this.normalizeEmail(dto.target)
      : normalizePhone(dto.target);
    const now = new Date();

    const record = await this.prisma.verificationCode.findFirst({
      where: {
        purpose,
        target,
        consumedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: 5 },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      const latest = await this.prisma.verificationCode.findFirst({
        where: { purpose, target },
        orderBy: { createdAt: 'desc' },
        select: { attempts: true, consumedAt: true, expiresAt: true },
      });
      if (latest && latest.consumedAt === null && latest.expiresAt <= now) {
        throw new GoneException({
          statusCode: HttpStatus.GONE,
          code: 'CODE_EXPIRED',
          message: 'Verification code has expired. Request a new code.',
        });
      }
      if (latest && latest.attempts >= 5) {
        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            code: 'RATE_LIMITED',
            message: 'Too many incorrect attempts. Request a new code.',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      throw new BadRequestException('Invalid or expired verification code.');
    }

    const isValid = await verify(record.codeHash, dto.code.trim());

    if (!isValid) {
      const failedAttempt = await this.prisma.verificationCode.updateMany({
        where: {
          id: record.id,
          attempts: record.attempts,
          consumedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          attempts: { increment: 1 },
          ...(record.attempts >= 4 ? { consumedAt: now } : {}),
        },
      });

      if (failedAttempt.count !== 1) {
        throw new BadRequestException(
          'Invalid or expired verification code.',
        );
      }

      throw new BadRequestException(
        record.attempts >= 4
          ? 'Too many incorrect attempts. Request a new code.'
          : 'Incorrect verification code.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const consumed = await tx.verificationCode.updateMany({
        where: {
          id: record.id,
          attempts: record.attempts,
          consumedAt: null,
          expiresAt: { gt: now },
        },
        data: { consumedAt: now },
      });

      if (consumed.count !== 1) {
        throw new BadRequestException(
          'Invalid or expired verification code.',
        );
      }

      const currentUser = await tx.user.findUnique({
        where: { id: record.userId },
        select: {
          emailVerifiedAt: true,
          phoneVerifiedAt: true,
          pendingEmail: true,
          pendingPhone: true,
          status: true,
        },
      });

      if (!currentUser) {
        throw new BadRequestException('Account not found.');
      }

      const pendingEmail = currentUser.pendingEmail
        ? this.normalizeEmail(currentUser.pendingEmail)
        : null;
      const pendingPhone = currentUser.pendingPhone
        ? normalizePhone(currentUser.pendingPhone)
        : null;
      if (purpose === 'EMAIL_CHANGE' && pendingEmail !== target) {
        throw new BadRequestException('This email change is no longer pending.');
      }
      if (purpose === 'PHONE_CHANGE' && pendingPhone !== target) {
        throw new BadRequestException('This phone change is no longer pending.');
      }

      if (purpose === 'EMAIL_CHANGE') {
        await tx.user.update({
          where: { id: record.userId },
          data: { email: target, pendingEmail: null, emailVerifiedAt: now },
        });
        return;
      }
      if (purpose === 'PHONE_CHANGE') {
        await tx.user.update({
          where: { id: record.userId },
          data: { phone: target, pendingPhone: null, phoneVerifiedAt: now },
        });
        return;
      }

      const emailVerifiedAt =
        purpose === 'EMAIL' ? now : currentUser.emailVerifiedAt;
      // SRS FR-CUS-001 allows email-first activation when SMS is unavailable.
      const shouldActivate =
        Boolean(emailVerifiedAt) &&
        currentUser.status === 'PENDING_VERIFICATION';

      await tx.user.update({
        where: { id: record.userId },
        data: {
          ...(purpose === 'EMAIL'
            ? { emailVerifiedAt: now }
            : { phoneVerifiedAt: now }),
          ...(shouldActivate ? { status: 'ACTIVE' } : {}),
        },
      });
    });

    return {
      message: `${isEmail ? 'Email' : 'Phone'} ${isContactChange ? 'updated and verified' : 'verified'} successfully.`,
    };
  }
  async login(dto: LoginDto, meta: LoginMeta = {}) {
    const rawIdentifier = dto.identifier.trim();
    const isEmail = rawIdentifier.includes('@');
    const normalizedIdentifier = isEmail
      ? this.normalizeEmail(rawIdentifier)
      : normalizePhone(rawIdentifier);

    const [accountStatus, ipStatus] = await Promise.all([
      this.loginAttemptService.getBlockStatus('ACCOUNT', normalizedIdentifier),
      meta.ipAddress
        ? this.loginAttemptService.getBlockStatus('IP', meta.ipAddress)
        : Promise.resolve({ blocked: false, retryAfterSeconds: 0 }),
    ]);

    if (accountStatus.blocked) {
      meta.onRetryAfter?.(accountStatus.retryAfterSeconds);
      throw new HttpException(
        {
          statusCode: HttpStatus.LOCKED,
          code: 'ACCOUNT_LOCKED',
          message: 'This account is temporarily locked. Try again later.',
        },
        HttpStatus.LOCKED,
      );
    }

    if (ipStatus.blocked) {
      meta.onRetryAfter?.(ipStatus.retryAfterSeconds);
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          code: 'RATE_LIMITED',
          message: 'Too many login attempts. Try again later.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.prisma.user.findFirst({
      where: isEmail
        ? { email: normalizedIdentifier }
        : { phone: normalizedIdentifier },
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

    if (!user) {
      await this.loginAttemptService.recordFailure('ACCOUNT', normalizedIdentifier);
      if (meta.ipAddress) {
        await this.loginAttemptService.recordFailure('IP', meta.ipAddress);
      }
      throw new UnauthorizedException('Invalid email/phone or password.');
    }

    const passwordValid = await verify(user.passwordHash, dto.password);
    if (!passwordValid) {
      await this.loginAttemptService.recordFailure('ACCOUNT', normalizedIdentifier);
      if (meta.ipAddress) {
        await this.loginAttemptService.recordFailure('IP', meta.ipAddress);
      }
      throw new UnauthorizedException('Invalid email/phone or password.');
    }

    if (user.status === 'PENDING_VERIFICATION') {
      throw new UnauthorizedException(
        'Please verify your email before logging in.',
      );
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid email/phone or password.');
    }

    await this.loginAttemptService.recordSuccess('ACCOUNT', normalizedIdentifier);

    const accessSecret = process.env.JWT_ACCESS_SECRET;
    const refreshSecret = process.env.JWT_REFRESH_SECRET;
    if (!accessSecret || !refreshSecret) {
      throw new UnauthorizedException('Authentication is unavailable.');
    }

    const roles = user.roles.map((r) => r.role);
    const refreshRawToken = randomBytes(32).toString('hex');
    const refreshTokenHash = this.hashToken(refreshRawToken);
    const expiresAt = new Date(Date.now() + refreshLifetimeMs());

    const sessionId = randomUUID();
    // Sign both tokens before persisting the session so a signing failure cannot
    // leave an unreachable active session row behind.
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: user.id, sid: sessionId, roles },
        { secret: accessSecret, expiresIn: accessLifetimeSeconds() },
      ),
      this.jwtService.signAsync(
        {
          sub: user.id,
          sid: sessionId,
          jti: refreshRawToken,
          type: 'refresh',
        },
        { secret: refreshSecret, expiresIn: refreshLifetimeSeconds() },
      ),
    ]);

    await this.prisma.userSession.create({
      data: {
        id: sessionId,
        userId: user.id,
        refreshTokenHash,
        userAgent: meta.userAgent ?? null,
        ipAddress: meta.ipAddress ?? null,
        expiresAt,
      },
      select: { id: true },
    });

    return {
      message: 'Login successful.',
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        roles,
      },
    };
  }

  async refresh(dto: Required<RefreshTokenDto>) {
    const refreshSecret = process.env.JWT_REFRESH_SECRET;
    const accessSecret = process.env.JWT_ACCESS_SECRET;

    if (!refreshSecret || !accessSecret) {
      throw new UnauthorizedException('Authentication is unavailable.');
    }

    let payload: RefreshPayload;

    try {
      payload = await this.jwtService.verifyAsync<RefreshPayload>(
        dto.refreshToken,
        { secret: refreshSecret },
      );
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    if (
      typeof payload.sub !== 'string' ||
      typeof payload.sid !== 'string' ||
      typeof payload.jti !== 'string' ||
      payload.type !== 'refresh'
    ) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    const now = new Date();
    const incomingHash = this.hashToken(payload.jti);

    const session = await this.prisma.userSession.findFirst({
      where: {
        id: payload.sid,
        userId: payload.sub,
        revokedAt: null,
        expiresAt: { gt: now },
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
      throw new UnauthorizedException('Session is invalid or expired.');
    }

    const nextRefreshRaw = randomBytes(32).toString('hex');
    const nextRefreshHash = this.hashToken(nextRefreshRaw);
    const nextExpiresAt = new Date(
      Date.now() + refreshLifetimeMs(),
    );

    const roles = session.user.roles.map((r) => r.role);
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: session.userId, sid: session.id, roles },
        { secret: accessSecret, expiresIn: accessLifetimeSeconds() },
      ),
      this.jwtService.signAsync(
        {
          sub: session.userId,
          sid: session.id,
          jti: nextRefreshRaw,
          type: 'refresh',
        },
        { secret: refreshSecret, expiresIn: refreshLifetimeSeconds() },
      ),
    ]);

    const rotated = await this.prisma.userSession.updateMany({
      where: {
        id: session.id,
        userId: session.userId,
        refreshTokenHash: incomingHash,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        refreshTokenHash: nextRefreshHash,
        expiresAt: nextExpiresAt,
        lastUsedAt: now,
      },
    });

    if (rotated.count !== 1) {
      // A validly signed refresh token whose hash no longer matches is a
      // reuse signal. Revoke this session so the entire token family ends.
      await this.prisma.userSession.updateMany({
        where: {
          id: session.id,
          userId: session.userId,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });
      throw new UnauthorizedException(
        'Refresh token is invalid, expired, or already used.',
      );
    }

    return {
      message: 'Token refreshed successfully.',
      accessToken,
      refreshToken,
    };
  }
  async logout(dto: Required<LogoutDto>) {
    const refreshSecret = process.env.JWT_REFRESH_SECRET;
    if (!refreshSecret) {
      return { message: 'Logged out successfully.' };
    }

    try {
      const payload = await this.jwtService.verifyAsync<RefreshPayload>(
        dto.refreshToken,
        { secret: refreshSecret },
      );

      if (
        payload.type === 'refresh' &&
        typeof payload.sub === 'string' &&
        typeof payload.sid === 'string' &&
        typeof payload.jti === 'string'
      ) {
        await this.prisma.userSession.updateMany({
          where: { id: payload.sid, userId: payload.sub, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    } catch {
      // Idempotent logout even if token is already expired/invalid
    }

    return { message: 'Logged out successfully.' };
  }
}
