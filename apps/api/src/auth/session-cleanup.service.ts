import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const REVOKED_SESSION_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class SessionCleanupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SessionCleanupService.name);
  private cleanupTimer?: ReturnType<typeof setInterval>;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      const removed = await this.cleanupExpiredSessions();
      if (removed > 0) this.logger.log(`Removed ${removed} expired authentication records.`);
    } catch {
      this.logger.error('Initial session cleanup failed; it will retry daily.');
    }

    this.cleanupTimer = setInterval(() => {
      void this.cleanupExpiredSessions().catch(() => {
        this.logger.error('Session cleanup failed; it will retry on the next cycle.');
      });
    }, CLEANUP_INTERVAL_MS);
    this.cleanupTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
  }

  async cleanupExpiredSessions(now = new Date()): Promise<number> {
    const revokedRetentionCutoff = new Date(
      now.getTime() - REVOKED_SESSION_RETENTION_MS,
    );
    const loginAttemptCutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const [sessions, attempts, verificationCodes] = await Promise.all([
      this.prisma.userSession.deleteMany({
        where: {
          OR: [
            { expiresAt: { lt: now } },
            { revokedAt: { lt: revokedRetentionCutoff } },
          ],
        },
      }),
      this.prisma.loginAttempt.deleteMany({
        where: { updatedAt: { lt: loginAttemptCutoff } },
      }),
      // Keep one day of OTP rows so the five-per-hour resend limit remains accurate.
      this.prisma.verificationCode.deleteMany({
        where: { createdAt: { lt: loginAttemptCutoff } },
      }),
    ]);
    return sessions.count + attempts.count + verificationCodes.count;
  }
}
