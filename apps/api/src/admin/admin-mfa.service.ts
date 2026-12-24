import { ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { verify as verifyPassword } from '@node-rs/argon2';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginAttemptService } from '../auth/login-attempt.service.js';

@Injectable()
export class AdminMfaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly attempts: LoginAttemptService,
  ) {}

  private async assertAdmin(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, passwordHash: true, status: true, roles: { select: { role: true } } },
    });
    const isAdmin = Boolean(user && user.status === 'ACTIVE' && user.roles.some((r) => r.role === 'ADMIN'));
    if (!isAdmin || !user) throw new ForbiddenException('An active administrator account is required.');
    return user;
  }

  async status(userId: string) {
    await this.assertAdmin(userId);
    return { enabled: false, setupRequired: true, recoveryCodesRemaining: 0, idleTimeoutMinutes: 30 };
  }

  async setup(userId: string, password: string) {
    const user = await this.assertAdmin(userId);
    if (!(await verifyPassword(user.passwordHash, password))) throw new UnauthorizedException('Current password is incorrect.');
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const bytes = randomBytes(20);
    let bits = 0;
    let value = 0;
    let secret = '';
    for (const byte of bytes) {
      value = (value << 8) | byte;
      bits += 8;
      while (bits >= 5) {
        secret += alphabet[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    await this.prisma.auditLog.create({
      data: { actorId: userId, action: 'ADMIN_MFA_SETUP', entityType: 'AdminMfa', entityId: userId, after: { setupStarted: true, schemaUnavailable: true } },
    });
    return { secret, otpauthUri: 'otpauth://totp/SmartMart:' + encodeURIComponent(user.email ?? userId) + '?secret=' + secret + '&issuer=SmartMart', setupRequired: true };
  }

  async enable(userId: string, sessionId: string, code: string, ipAddress?: string) {
    void userId; void sessionId; void code; void ipAddress;
    throw new ConflictException('Admin MFA persistence is not enabled in the current database schema.');
  }

  async verifySession(userId: string, sessionId: string, code: string, ipAddress?: string) {
    void userId; void sessionId; void code; void ipAddress;
    throw new ConflictException('Admin MFA verification is not enabled in the current database schema.');
  }

  async assertSessionVerified(userId: string, sessionId: string) {
    await this.assertAdmin(userId);
    const session = await this.prisma.userSession.findUnique({ where: { id: sessionId }, select: { id: true, revokedAt: true, expiresAt: true } });
    if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Session is invalid or revoked.');
    }
    throw new UnauthorizedException('Complete administrator authenticator verification to continue.');
  }
}
