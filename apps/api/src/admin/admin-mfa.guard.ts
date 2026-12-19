import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AdminMfaService } from './admin-mfa.service.js';

type AdminRequest = Request & {
  user?: { id: string; roles: string[] };
  sessionId?: string;
};

@Injectable()
export class AdminMfaGuard implements CanActivate {
  constructor(private readonly adminMfa: AdminMfaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    const userId = request.user?.id;
    const sessionId = request.sessionId;
    if (!userId || !sessionId || !request.user?.roles.includes('ADMIN')) {
      throw new UnauthorizedException('An authenticated administrator session is required.');
    }
    await this.adminMfa.assertSessionVerified(userId, sessionId);
    return true;
  }
}
