import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';

type AccessPayload = {
  sub: string;
  sid: string;
  roles?: string[];
};

type AuthenticatedRequest = Request & {
  sessionId?: string;
  user?: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    roles: string[];
  };
};

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Access token is required.');
    }

    const token = authorization.slice(7);
    const secret = process.env.JWT_ACCESS_SECRET;

    if (!secret) {
      throw new UnauthorizedException('Authentication is unavailable.');
    }

    let payload: AccessPayload;

    try {
      payload = await this.jwtService.verifyAsync<AccessPayload>(token, {
        secret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token.');
    }

    if (
      typeof payload.sub !== 'string' ||
      typeof payload.sid !== 'string'
    ) {
      throw new UnauthorizedException('Invalid access token.');
    }

    const session = await this.prisma.userSession.findFirst({
      where: {
        id: payload.sid,
        userId: payload.sub,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        user: { status: 'ACTIVE' },
      },
      select: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            roles: {
              select: { role: true },
            },
          },
        },
      },
    });

    if (!session) {
      throw new UnauthorizedException('Session is invalid or revoked.');
    }

    request.sessionId = payload.sid;
    request.user = {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      phone: session.user.phone,
      roles: session.user.roles.map((item) => item.role),
    };

    return true;
  }
}
