import {
  ConflictException,
  ForbiddenException,
  Injectable,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { verify as verifyPassword } from '@node-rs/argon2';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginAttemptService } from '../auth/login-attempt.service.js';
import {
  decryptTotpSecret,
  encryptTotpSecret,
  matchTotp,
  newTotpSecret,
} from './admin-totp.js';

const MFA_LOCK_SCOPE = 'ACCOUNT' as const;
const MFA_IDLE_TIMEOUT_MS = 30 * 60 * 1000;

class InvalidMfaCodeError extends Error {}

@Injectable()
export class AdminMfaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly attempts: LoginAttemptService,
  ) {}

  private attemptKey(userId: string) {
    return `admin-mfa:${userId}`;
  }

  private async assertAdmin(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, status: 'ACTIVE', roles: { some: { role: 'ADMIN' } } },
      select: { id: true, email: true, phone: true, passwordHash: true },
    });
    if (!user) throw new ForbiddenException('An active administrator account is required.');
    return user;
  }

  async status(userId: string) {
    await this.assertAdmin(userId);
    const record = await this.prisma.adminMfa.findUnique({
      where: { userId },
      select: { enabledAt: true, recoveryCodeHashes: true },
    });
    return {
      enabled: Boolean(record?.enabledAt),
      setupRequired: !record?.enabledAt,
      recoveryCodesRemaining: record?.enabledAt ? record.recoveryCodeHashes.length : 0,
      idleTimeoutMinutes: 30,
    };
  }

  async setup(userId: string, password: string) {
    const user = await this.assertAdmin(userId);
    if (!(await verifyPassword(user.passwordHash, password))) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    const existing = await this.prisma.adminMfa.findUnique({ where: { userId } });
    if (existing?.enabledAt) {
      throw new ConflictException('Authenticator MFA is already enabled. This endpoint cannot reset administrator MFA.');
    }

    const secret = existing ? decryptTotpSecret(existing.secretCiphertext) : newTotpSecret();
    const secretCiphertext = existing?.secretCiphertext ?? encryptTotpSecret(secret);
    if (!existing) {
      await this.prisma.$transaction(async (tx) => {
        await tx.adminMfa.create({
          data: { userId, secretCiphertext },
        });
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: 'ADMIN_MFA_SETUP',
            entityType: 'AdminMfa',
            entityId: userId,
            after: { setupStarted: true },
          },
        });
      });
    }

    const accountLabel = user.email ?? user.phone ?? user.id;
    const otpauthUrl =
      `otpauth://totp/${encodeURIComponent(`SmartMart:${accountLabel}`)}` +
      `?secret=${secret}&issuer=SmartMart&algorithm=SHA1&digits=6&period=30`;

    return {
      secret,
      otpauthUrl,
      algorithm: 'SHA1',
      digits: 6,
      periodSeconds: 30,
      message: 'Add this account to an authenticator app, then confirm with the current six-digit code.',
    };
  }

  async enable(userId: string, sessionId: string, code: string, ipAddress?: string) {
    await this.assertAdmin(userId);
    const key = this.attemptKey(userId);
    if (await this.attempts.isBlocked(MFA_LOCK_SCOPE, key)) {
      throw new HttpException('Too many invalid authenticator codes. Try again in 15 minutes.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const backupCodes = Array.from({ length: 10 }, () => randomBytes(6).toString('hex').toUpperCase());
    const backupCodeHashes = backupCodes.map((value) => this.hashRecoveryCode(value));
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "userId" FROM "AdminMfa" WHERE "userId" = ${userId}::uuid FOR UPDATE`;
        const record = await tx.adminMfa.findUnique({ where: { userId } });
        if (!record) throw new ConflictException('Start authenticator setup before enabling MFA.');
        if (record.enabledAt) throw new ConflictException('Authenticator MFA is already enabled.');

        const step = matchTotp(decryptTotpSecret(record.secretCiphertext), code, Date.now(), record.lastTotpStep);
        if (step === null) throw new InvalidMfaCodeError();

        const session = await tx.userSession.updateMany({
          where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: new Date() } },
          data: { adminMfaVerifiedAt: new Date() },
        });
        if (session.count !== 1) throw new UnauthorizedException('Admin session is invalid or expired.');

        await tx.adminMfa.update({
          where: { userId },
          data: { enabledAt: new Date(), lastTotpStep: step, recoveryCodeHashes: backupCodeHashes },
        });
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: 'ADMIN_MFA_ENABLE',
            entityType: 'AdminMfa',
            entityId: userId,
            ipAddress,
            after: { enabled: true, recoveryCodesIssued: backupCodes.length },
          },
        });
      }, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (error instanceof InvalidMfaCodeError) {
        await this.attempts.recordFailure(MFA_LOCK_SCOPE, key);
        throw new UnauthorizedException('The authenticator code is invalid or has already been used.');
      }
      throw error;
    }

    await this.attempts.recordSuccess(MFA_LOCK_SCOPE, key);
    return {
      enabled: true,
      backupCodes,
      message: 'MFA is enabled. Save these recovery codes somewhere safe; they are shown only once.',
    };
  }

  async verifySession(userId: string, sessionId: string, code: string, ipAddress?: string) {
    await this.assertAdmin(userId);
    const key = this.attemptKey(userId);
    if (await this.attempts.isBlocked(MFA_LOCK_SCOPE, key)) {
      throw new HttpException('Too many invalid authenticator codes. Try again in 15 minutes.', HttpStatus.TOO_MANY_REQUESTS);
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "userId" FROM "AdminMfa" WHERE "userId" = ${userId}::uuid FOR UPDATE`;
        const record = await tx.adminMfa.findUnique({ where: { userId } });
        if (!record?.enabledAt) {
          throw new ConflictException('Authenticator MFA has not been enabled for this account.');
        }

        const now = new Date();
        let acceptedStep: bigint | null = null;
        let recoveryCodeHashes = record.recoveryCodeHashes;
        const step = matchTotp(decryptTotpSecret(record.secretCiphertext), code, now.getTime(), record.lastTotpStep);
        if (step !== null) {
          acceptedStep = step;
        } else {
          const candidateHash = this.hashRecoveryCode(code.trim().toUpperCase());
          const candidate = Buffer.from(candidateHash, 'hex');
          const index = recoveryCodeHashes.findIndex((stored) => {
            const storedBytes = Buffer.from(stored, 'hex');
            return storedBytes.length === candidate.length && timingSafeEqual(storedBytes, candidate);
          });
          if (index < 0) throw new InvalidMfaCodeError();
          recoveryCodeHashes = recoveryCodeHashes.filter((_, itemIndex) => itemIndex !== index);
        }

        const updatedSession = await tx.userSession.updateMany({
          where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: now } },
          data: { adminMfaVerifiedAt: now },
        });
        if (updatedSession.count !== 1) throw new UnauthorizedException('Admin session is invalid or expired.');

        await tx.adminMfa.update({
          where: { userId },
          data: {
            ...(acceptedStep !== null ? { lastTotpStep: acceptedStep } : {}),
            recoveryCodeHashes,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: 'ADMIN_MFA_VERIFY',
            entityType: 'UserSession',
            entityId: sessionId,
            ipAddress,
            after: {
              method: acceptedStep !== null ? 'TOTP' : 'RECOVERY_CODE',
              recoveryCodesRemaining: recoveryCodeHashes.length,
            },
          },
        });
      }, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (error instanceof InvalidMfaCodeError) {
        await this.attempts.recordFailure(MFA_LOCK_SCOPE, key);
        throw new UnauthorizedException('The authenticator code is invalid, expired or already used.');
      }
      throw error;
    }

    await this.attempts.recordSuccess(MFA_LOCK_SCOPE, key);
    return { verified: true, idleTimeoutMinutes: 30 };
  }

  async assertSessionVerified(userId: string, sessionId: string) {
    const now = new Date();
    const [mfa, session] = await Promise.all([
      this.prisma.adminMfa.findUnique({
        where: { userId },
        select: { enabledAt: true },
      }),
      this.prisma.userSession.findFirst({
        where: {
          id: sessionId,
          userId,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        select: { adminMfaVerifiedAt: true },
      }),
    ]);

    if (!mfa?.enabledAt || !session?.adminMfaVerifiedAt) {
      throw new UnauthorizedException('Complete administrator authenticator verification to continue.');
    }
    if (now.getTime() - session.adminMfaVerifiedAt.getTime() > MFA_IDLE_TIMEOUT_MS) {
      throw new UnauthorizedException('Administrator session timed out. Verify your authenticator code again.');
    }

    const refreshed = await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: now } },
      data: { adminMfaVerifiedAt: now, lastUsedAt: now },
    });
    if (refreshed.count !== 1) throw new UnauthorizedException('Admin session is invalid or expired.');
  }

  private hashRecoveryCode(value: string) {
    return createHash('sha256').update(value).digest('hex');
  }
}
