import {
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';

type LoginAttemptScope = 'ACCOUNT' | 'IP';

@Injectable()
export class LoginAttemptService {
  private readonly windowMs = 15 * 60 * 1000;
  private readonly accountLimit = 5;
  private readonly ipLimit = 20;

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

  async isBlocked(
    scope: LoginAttemptScope,
    value: string,
  ): Promise<boolean> {
    const keyHash = this.makeKey(scope, value);
    const record = await this.prisma.loginAttempt.findUnique({
      where: { keyHash },
      select: { lockedUntil: true },
    });

    return Boolean(
      record?.lockedUntil && record.lockedUntil > new Date(),
    );
  }

  async recordFailure(
    scope: LoginAttemptScope,
    value: string,
  ): Promise<void> {
    const keyHash = this.makeKey(scope, value);
    const now = new Date();
    const limit = scope === 'ACCOUNT'
      ? this.accountLimit
      : this.ipLimit;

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
              <= ${new Date(now.getTime() - this.windowMs)}
            THEN 1
            ELSE "LoginAttempt"."failedAttempts" + 1
          END,
          "windowStartedAt" = CASE
            WHEN "LoginAttempt"."windowStartedAt"
              <= ${new Date(now.getTime() - this.windowMs)}
            THEN ${now}
            ELSE "LoginAttempt"."windowStartedAt"
          END,
          "lockedUntil" = CASE
            WHEN "LoginAttempt"."lockedUntil" > ${now}
            THEN "LoginAttempt"."lockedUntil"
            WHEN (
              CASE
                WHEN "LoginAttempt"."windowStartedAt"
                  <= ${new Date(now.getTime() - this.windowMs)}
                THEN 1
                ELSE "LoginAttempt"."failedAttempts" + 1
              END
            ) >= ${limit}
            THEN ${new Date(now.getTime() + this.windowMs)}
            ELSE NULL
          END,
          "updatedAt" = ${now}
      `;
    });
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

