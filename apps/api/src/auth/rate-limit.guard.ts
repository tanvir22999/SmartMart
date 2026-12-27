import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginAttemptService } from './login-attempt.service.js';
import {
  RATE_LIMIT_LIMITS,
  RATE_LIMIT_POLICY_KEY,
  type RateLimitPolicy,
} from './rate-limit.decorator.js';

export function normalizeClientIp(rawIp: string | undefined): string | null {
  if (!rawIp) return null;
  const trimmed = rawIp.trim().toLowerCase();
  if (!trimmed) return null;
  if (trimmed.startsWith('::ffff:')) {
    return trimmed.slice('::ffff:'.length);
  }
  return trimmed;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly loginAttemptService: LoginAttemptService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Opt-in enforcement: disabled by default until Owner approves runtime rollout.
    if (process.env.RATE_LIMIT_ENABLED !== '1') {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    // Preflight requests must never consume a business-operation bucket.
    if (request.method === 'OPTIONS') {
      return true;
    }

    const policy = this.reflector.getAllAndOverride<RateLimitPolicy | undefined>(
      RATE_LIMIT_POLICY_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!policy || policy === 'EXEMPT') {
      return true;
    }

    if (policy === 'PUBLIC_READ') {
      const ip = this.requireClientIp(request);
      return this.enforce('PUBLIC_READ', ip, RATE_LIMIT_LIMITS.PUBLIC_READ, response);
    }

    if (policy === 'PROTECTED_GET') {
      const userId = await this.extractVerifiedUserId(request);
      if (userId) {
        // Verified authenticated GETs are NOT anonymous public reads.
        return this.enforce('PROTECTED_GET_USER', userId, RATE_LIMIT_LIMITS.PUBLIC_READ, response);
      }
      // Anonymous or forged tokens on protected GETs still get IP protection
      // before AuthGuard/RolesGuard/AdminMfaGuard reject them.
      const ip = this.requireClientIp(request);
      return this.enforce('PROTECTED_GET_IP', ip, RATE_LIMIT_LIMITS.PUBLIC_READ, response);
    }

    if (policy === 'USER_WRITE' || policy === 'MESSAGE' || policy === 'AI') {
      const userId = await this.extractVerifiedUserId(request);
      if (!userId) {
        // Never trust request-body userId. Let AuthGuard reject unauthenticated calls,
        // and do not invent an anonymous-write fallback policy.
        return true;
      }
      return this.enforce(policy, userId, RATE_LIMIT_LIMITS[policy], response);
    }

    return true;
  }

  private requireClientIp(request: Request): string {
    const ip = normalizeClientIp(request.ip);
    if (!ip) {
      throw new ServiceUnavailableException({
        statusCode: 503,
        code: 'RATE_LIMIT_UNAVAILABLE',
        message: 'Client address could not be determined safely.',
      });
    }
    return ip;
  }

  private async extractVerifiedUserId(request: Request): Promise<string | null> {
    const header = request.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) return null;
    const token = header.slice('Bearer '.length).trim();
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!token || !secret) return null;
    try {
      const payload = await this.jwtService.verifyAsync<{ sub?: unknown; sid?: unknown }>(token, {
        secret,
      });
      if (
        typeof payload?.sub !== 'string' ||
        !payload.sub ||
        typeof payload?.sid !== 'string' ||
        !payload.sid
      ) {
        return null;
      }
      // Verify the session is active so a revoked (but unexpired) JWT cannot
      // exhaust the former user's rate-limit bucket before AuthGuard rejects it.
      const session = await this.prisma.userSession.findFirst({
        where: {
          id: payload.sid,
          userId: payload.sub,
          revokedAt: null,
          expiresAt: { gt: new Date() },
          user: { status: 'ACTIVE' },
        },
        select: { userId: true },
      });
      return session?.userId ?? null;
    } catch {
      return null;
    }
  }

  private async enforce(
    policyName: string,
    subject: string,
    cfg: { limit: number; windowMs: number },
    response: Response,
  ): Promise<boolean> {
    const result = await this.loginAttemptService.consumeRateLimit(
      policyName,
      subject,
      cfg.limit,
      cfg.windowMs,
    );
    if (!result.allowed) {
      response.setHeader('Retry-After', String(result.retryAfterSeconds));
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please try again later.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }
}
