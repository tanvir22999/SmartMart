import {
  BadRequestException,
  GoneException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmailOtpService } from './email-otp.service.js';
import { LoginAttemptService } from './login-attempt.service.js';
import { isCommonPassword } from './password-policy.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import type { ResetPasswordDto } from './dto/reset-password.dto.js';

/** SRS FR-CUS-003: a reset code is valid for 15 minutes and works once. */
export const RESET_CODE_MINUTES = 15;
const RESET_COOLDOWN_MS = 60 * 1000;
const RESET_HOURLY_LIMIT = 5;
const RESET_WINDOW_MS = 15 * 60 * 1000;
const RESET_RATE_LIMIT = 5;
const MAX_CODE_ATTEMPTS = 5;

const INVALID_CODE = 'The reset code is invalid or has expired.';

type ResetRequestMeta = {
  ipAddress?: string;
  onRetryAfter?: (seconds: number) => void;
};

@Injectable()
export class PasswordService {
  private readonly logger = new Logger(PasswordService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailOtpService: EmailOtpService,
    private readonly loginAttemptService: LoginAttemptService,
  ) {}

  private normalizeEmail(value: string) {
    return value.trim().toLowerCase();
  }

  private assertAcceptablePassword(password: string) {
    if (isCommonPassword(password)) {
      throw new BadRequestException('Choose a password that is not commonly used.');
    }
  }

  private async enforceResetRateLimit(
    action: 'PWD_FORGOT' | 'PWD_RESET',
    identifierKey: string,
    meta: ResetRequestMeta,
  ): Promise<void> {
    // Check IP first so an already-throttled IP cannot needlessly consume an account's bucket.
    if (meta.ipAddress) {
      const ipResult = await this.loginAttemptService.consumeRateLimit(
        `${action}_IP`,
        meta.ipAddress,
        RESET_RATE_LIMIT,
        RESET_WINDOW_MS,
      );
      if (!ipResult.allowed) {
        meta.onRetryAfter?.(ipResult.retryAfterSeconds);
        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            code: 'RATE_LIMITED',
            message: 'Too many password reset requests. Try again later.',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const accountResult = await this.loginAttemptService.consumeRateLimit(
      `${action}_ACCT`,
      identifierKey,
      RESET_RATE_LIMIT,
      RESET_WINDOW_MS,
    );
    if (!accountResult.allowed) {
      meta.onRetryAfter?.(accountResult.retryAfterSeconds);
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          code: 'RATE_LIMITED',
          message: 'Too many password reset requests. Try again later.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /**
   * Starts a reset. The answer is identical for unknown, unverified, phone-only
   * and throttled identifiers so the endpoint cannot be used to find accounts.
   * Codes go to the verified email address; SMS delivery is not configured yet.
   */
  async requestReset(dto: ForgotPasswordDto, meta: ResetRequestMeta = {}) {
    const response = {
      message: 'If an account matches, a reset code has been sent to its email address.',
      expiresInSeconds: RESET_CODE_MINUTES * 60,
    };
    const identifier = dto.identifier.trim();
    const target = this.normalizeEmail(identifier);

    // Rate-limit BEFORE checking account existence so 429 never enumerates accounts.
    await this.enforceResetRateLimit('PWD_FORGOT', target, meta);

    if (!identifier.includes('@')) return response;

    const user = await this.prisma.user.findFirst({
      where: { email: target, status: 'ACTIVE', emailVerifiedAt: { not: null } },
      select: { id: true, name: true },
    });
    if (!user) return response;

    const otp = randomInt(100000, 1000000).toString();
    const codeHash = await hash(otp);
    const now = new Date();

    const issued = await this.prisma.$transaction(async (tx) => {
      // One request at a time per account keeps the cooldown and cap honest.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${user.id}::uuid FOR UPDATE`;
      const latest = await tx.verificationCode.findFirst({
        where: { userId: user.id, purpose: 'PASSWORD_RESET', target },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      });
      if (latest && now.getTime() - latest.createdAt.getTime() < RESET_COOLDOWN_MS) {
        return false;
      }
      const recent = await tx.verificationCode.count({
        where: {
          purpose: 'PASSWORD_RESET',
          target,
          createdAt: { gte: new Date(now.getTime() - 60 * 60 * 1000) },
        },
      });
      if (recent >= RESET_HOURLY_LIMIT) return false;

      // A newer request replaces any earlier unused code.
      await tx.verificationCode.updateMany({
        where: { userId: user.id, purpose: 'PASSWORD_RESET', consumedAt: null },
        data: { consumedAt: now },
      });
      await tx.verificationCode.create({
        data: {
          userId: user.id,
          purpose: 'PASSWORD_RESET',
          target,
          codeHash,
          expiresAt: new Date(now.getTime() + RESET_CODE_MINUTES * 60 * 1000),
        },
      });
      return true;
    });

    if (issued) {
      const delivered = await this.emailOtpService.sendPasswordResetEmail({
        to: target,
        name: user.name,
        otp,
        expiresInMinutes: RESET_CODE_MINUTES,
      });
      if (!delivered) this.logger.warn('Password reset email could not be delivered.');
      if (['development', 'test'].includes(process.env.NODE_ENV ?? '')) {
        console.info(`[DEV OTP] PASSWORD_RESET (${target.slice(0, 2)}***): ${otp}`);
      }
    }
    return response;
  }

  /** Sets a new password with a reset code, then ends every session. */
  async resetPassword(dto: ResetPasswordDto, meta: ResetRequestMeta = {}) {
    const identifier = dto.identifier.trim();
    const target = this.normalizeEmail(identifier);

    // SRS §12.10: 5 per 15 minutes per account AND IP.
    await this.enforceResetRateLimit('PWD_RESET', target, meta);

    if (!identifier.includes('@')) throw new BadRequestException(INVALID_CODE);
    this.assertAcceptablePassword(dto.newPassword);

    const now = new Date();
    const record = await this.prisma.verificationCode.findFirst({
      where: {
        purpose: 'PASSWORD_RESET',
        target,
        consumedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: MAX_CODE_ATTEMPTS },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!record) {
      const latest = await this.prisma.verificationCode.findFirst({
        where: { purpose: 'PASSWORD_RESET', target },
        orderBy: { createdAt: 'desc' },
        select: { consumedAt: true, expiresAt: true },
      });
      if (latest && latest.consumedAt === null && latest.expiresAt <= now) {
        throw new GoneException({
          statusCode: HttpStatus.GONE,
          code: 'CODE_EXPIRED',
          message: INVALID_CODE,
        });
      }
      throw new BadRequestException(INVALID_CODE);
    }

    if (!(await verify(record.codeHash, dto.code))) {
      // Serialize failed attempts on the code row. A stale attempts value
      // must never allow concurrent guesses to skip the five-attempt limit.
      await this.prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<Array<{ attempts: number }>>`
          SELECT "attempts"
          FROM "VerificationCode"
          WHERE "id" = ${record.id}::uuid
            AND "consumedAt" IS NULL
            AND "expiresAt" > ${now}
            AND "attempts" < ${MAX_CODE_ATTEMPTS}
          FOR UPDATE
        `;
        const current = rows[0];
        if (!current) return;
        const attempts = current.attempts + 1;
        await tx.verificationCode.update({
          where: { id: record.id },
          data: {
            attempts,
            ...(attempts >= MAX_CODE_ATTEMPTS ? { consumedAt: now } : {}),
          },
        });
      });
      throw new BadRequestException(INVALID_CODE);
    }

    const passwordHash = await hash(dto.newPassword);
    const user = await this.prisma.$transaction(async (tx) => {
      // Only one request can spend the code; a replay finds it consumed.
      const claimed = await tx.verificationCode.updateMany({
        where: { id: record.id, consumedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (claimed.count !== 1) throw new BadRequestException(INVALID_CODE);

      const account = await tx.user.findFirst({
        where: { id: record.userId, status: 'ACTIVE' },
        select: { id: true, name: true, email: true },
      });
      if (!account) throw new BadRequestException(INVALID_CODE);

      await tx.user.update({ where: { id: account.id }, data: { passwordHash } });
      await tx.userSession.updateMany({
        where: { userId: account.id, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.verificationCode.updateMany({
        where: { userId: account.id, purpose: 'PASSWORD_RESET', consumedAt: null },
        data: { consumedAt: now },
      });
      await tx.auditLog.create({
        data: {
          actorId: account.id,
          action: 'PASSWORD_RESET',
          entityType: 'USER',
          entityId: account.id,
        },
      });
      return account;
    });

    // Proof of email ownership also lifts a sign-in lockout.
    await this.loginAttemptService.recordSuccess('ACCOUNT', target);
    if (user.email) {
      await this.emailOtpService.sendPasswordChangedNotice({
        to: user.email,
        name: user.name,
        how: 'reset',
      });
    }
    return { message: 'Your password has been reset. Sign in with the new password.' };
  }

  /** Changes the password of the signed-in user and ends all their other sessions. */
  async changePassword(userId: string, currentSessionId: string, dto: ChangePasswordDto) {
    const throttleKey = `PASSWORD_CHANGE:${userId}`;
    if (await this.loginAttemptService.isBlocked('ACCOUNT', throttleKey)) {
      throw new HttpException(
        'Too many incorrect attempts. Try again in 15 minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const user = await this.prisma.user.findFirst({
      where: { id: userId, status: 'ACTIVE' },
      select: { id: true, name: true, email: true, passwordHash: true },
    });
    if (!user) throw new NotFoundException('Account not found.');

    // 400, not 401: a wrong current password must not look like an expired login.
    if (!(await verify(user.passwordHash, dto.currentPassword))) {
      await this.loginAttemptService.recordFailure('ACCOUNT', throttleKey);
      throw new BadRequestException('The current password is incorrect.');
    }
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException('Choose a password different from the current one.');
    }
    this.assertAcceptablePassword(dto.newPassword);

    const passwordHash = await hash(dto.newPassword);
    const now = new Date();
    const revoked = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      const others = await tx.userSession.updateMany({
        where: { userId: user.id, revokedAt: null, id: { not: currentSessionId } },
        data: { revokedAt: now },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: 'PASSWORD_CHANGED',
          entityType: 'USER',
          entityId: user.id,
          after: { otherSessionsRevoked: others.count },
        },
      });
      return others.count;
    });

    await this.loginAttemptService.recordSuccess('ACCOUNT', throttleKey);
    if (user.email) {
      await this.emailOtpService.sendPasswordChangedNotice({
        to: user.email,
        name: user.name,
        how: 'changed',
      });
    }
    return { message: 'Your password has been changed.', otherSessionsRevoked: revoked };
  }

  /** Active sessions of the signed-in user, newest activity first. */
  async listSessions(userId: string, currentSessionId: string) {
    const sessions = await this.prisma.userSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: [{ lastUsedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
      take: 50,
      select: { id: true, userAgent: true, ipAddress: true, createdAt: true, lastUsedAt: true },
    });
    return {
      items: sessions.map((session) => ({
        ...session,
        userAgent: session.userAgent?.slice(0, 200) ?? null,
        current: session.id === currentSessionId,
      })),
    };
  }

  /** Signs out one of the user's own sessions; other users' sessions look absent. */
  async revokeSession(userId: string, sessionId: string) {
    const now = new Date();
    const result = await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: now },
    });
    if (result.count !== 1) throw new NotFoundException('Session not found.');
    await this.prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'SESSION_REVOKED',
        entityType: 'SESSION',
        entityId: sessionId,
      },
    });
    return { message: 'Session signed out.' };
  }
}
