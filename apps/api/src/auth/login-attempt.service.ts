import {
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';

type LoginAttemptScope = 'ACCOUNT' | 'IP' | 'RATE_LIMIT';

export type BlockStatus = {
  blocked: boolean;
  retryAfterSeconds: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

@Injectable()
export class LoginAttemptService {
  private readonly logger = new Logger(LoginAttemptService.name);
  private readonly windowMs = 15 * 60 * 1000;
  private readonly accountLimit = 5;
  private readonly ipLimit = 5;

  constructor(private readonly prisma: PrismaService) {}

  private makeKey(scope: LoginAttemptScope, value: string): string {
    const secret = process.env.LOGIN_ATTEMPT_SECRET;

    if (!secret || secret.length < 32) {
      throw new InternalServerErrorException(
        'Login security configuration is missing.',
      );
    }

    return createHmac('sha256', secret)
      .update(`${scope}:${value}`)
      .digest('hex');
  }

  async getBlockStatus(
    scope: LoginAttemptScope,
    value: string,
    now = new Date(),
  ): Promise<BlockStatus> {
    const keyHash = this.makeKey(scope, value);
    try {
      const record = await this.prisma.loginAttempt.findUnique({
        where: { keyHash },
        select: { lockedUntil: true },
      });

      if (!record?.lockedUntil || record.lockedUntil <= now) {
        return { blocked: false, retryAfterSeconds: 0 };
      }

      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((record.lockedUntil.getTime() - now.getTime()) / 1000),
      );
      return { blocked: true, retryAfterSeconds };
    } catch {
      this.logger.error('Security counter lookup failed; failing closed.');
      throw new ServiceUnavailableException({
        statusCode: 503,
        code: 'RATE_LIMIT_UNAVAILABLE',
        message: 'Security checks are temporarily unavailable. Please try again shortly.',
      });
    }
  }

  async isBlocked(
    scope: LoginAttemptScope,
    value: string,
  ): Promise<boolean> {
    const status = await this.getBlockStatus(scope, value);
    return status.blocked;
  }

  async recordFailure(
    scope: LoginAttemptScope,
    value: string,
    options?: { limit?: number; windowMs?: number },
  ): Promise<void> {
    const keyHash = this.makeKey(scope, value);
    const now = new Date();
    const windowMs = options?.windowMs ?? this.windowMs;
    const limit = options?.limit ?? (scope === 'ACCOUNT'
      ? this.accountLimit
      : this.ipLimit);

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`
          INSERT INTO "LoginAttempt"
            ("id", "scope", "keyHash", "failedAttempts",
             "windowStartedAt", "lockedUntil", "updatedAt")
          VALUES
            (gen_random_uuid(), ${scope}, ${keyHash}, 1,
             ${now}, NULL, ${now})
          ON CONFLICT ("keyHash")
          DO UPDATE SET
            "failedAttempts" = CASE
              WHEN "LoginAttempt"."windowStartedAt"
                <= ${new Date(now.getTime() - windowMs)}
              THEN 1
              ELSE "LoginAttempt"."failedAttempts" + 1
            END,
            "windowStartedAt" = CASE
              WHEN "LoginAttempt"."windowStartedAt"
                <= ${new Date(now.getTime() - windowMs)}
              THEN ${now}
              ELSE "LoginAttempt"."windowStartedAt"
            END,
            "lockedUntil" = CASE
              WHEN "LoginAttempt"."lockedUntil" > ${now}
              THEN "LoginAttempt"."lockedUntil"
              WHEN (
                CASE
                  WHEN "LoginAttempt"."windowStartedAt"
                    <= ${new Date(now.getTime() - windowMs)}
                  THEN 1
                  ELSE "LoginAttempt"."failedAttempts" + 1
                END
              ) >= ${limit}
              THEN ${new Date(now.getTime() + windowMs)}
              ELSE NULL
            END,
            "updatedAt" = ${now}
        `;
      });
    } catch {
      this.logger.error('Security counter update failed; failing closed.');
      throw new ServiceUnavailableException({
        statusCode: 503,
        code: 'RATE_LIMIT_UNAVAILABLE',
        message: 'Security checks are temporarily unavailable. Please try again shortly.',
      });
    }
  }

  /**
   * Atomic fixed-window counter backed by the existing LoginAttempt table.
   * Uses HMAC-SHA256 keys so raw IPs, emails, phones, and user IDs are never stored.
   * Fails closed if persistence is unavailable.
   */
  async consumeRateLimit(
    policy: string,
    subject: string,
    limit: number,
    windowMs: number,
    now = new Date(),
  ): Promise<RateLimitResult> {
    const keyHash = this.makeKey('RATE_LIMIT', `${policy}:${subject}`);
    const windowCutoff = new Date(now.getTime() - windowMs);

    try {
      const rows = await this.prisma.$queryRaw<
        Array<{ failedAttempts: number; windowStartedAt: Date }>
      >`
        INSERT INTO "LoginAttempt"
          ("id", "scope", "keyHash", "failedAttempts",
           "windowStartedAt", "lockedUntil", "updatedAt")
        VALUES
          (gen_random_uuid(), 'RATE_LIMIT', ${keyHash}, 1,
           ${now}, NULL, ${now})
        ON CONFLICT ("keyHash")
        DO UPDATE SET
          "failedAttempts" = CASE
            WHEN "LoginAttempt"."windowStartedAt" <= ${windowCutoff}
            THEN 1
            ELSE "LoginAttempt"."failedAttempts" + 1
          END,
          "windowStartedAt" = CASE
            WHEN "LoginAttempt"."windowStartedAt" <= ${windowCutoff}
            THEN ${now}
            ELSE "LoginAttempt"."windowStartedAt"
          END,
          "lockedUntil" = NULL,
          "updatedAt" = ${now}
        RETURNING "failedAttempts", "windowStartedAt"
      `;

      const row = rows[0];
      if (!row) {
        throw new Error('Missing counter row');
      }

      const count = Number(row.failedAttempts);
      const resetAtMs = row.windowStartedAt.getTime() + windowMs;
      const retryAfterSeconds = Math.max(
        1,
        Math.min(
          Math.ceil(windowMs / 1000),
          Math.ceil((resetAtMs - now.getTime()) / 1000),
        ),
      );
      const allowed = count <= limit;
      return {
        allowed,
        remaining: Math.max(0, limit - count),
        retryAfterSeconds: allowed ? 0 : retryAfterSeconds,
      };
    } catch {
      this.logger.error('Rate-limit counter update failed; failing closed.');
      throw new ServiceUnavailableException({
        statusCode: 503,
        code: 'RATE_LIMIT_UNAVAILABLE',
        message: 'Request throttling is temporarily unavailable. Please try again shortly.',
      });
    }
  }

  async recordSuccess(
    scope: LoginAttemptScope,
    value: string,
  ): Promise<void> {
    const keyHash = this.makeKey(scope, value);

    await this.prisma.loginAttempt.deleteMany({
      where: { keyHash },
    });
  }
}

