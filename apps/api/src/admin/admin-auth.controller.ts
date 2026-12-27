import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from '../auth/auth.service.js';
import { LoginDto } from '../auth/dto/login.dto.js';
import {
  REFRESH_COOKIE,
  refreshCookieOptions,
  refreshLifetimeMs,
} from '../auth/refresh-cookie.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';
import { normalizeClientIp } from '../auth/rate-limit.guard.js';

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @RateLimit('EXEMPT')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.login(dto, {
      userAgent: request.headers['user-agent'],
      ipAddress: normalizeClientIp(request.ip) ?? undefined,
      onRetryAfter: (seconds) => response.setHeader('Retry-After', String(seconds)),
    });
    if (!result.user.roles.includes('ADMIN')) {
      await this.auth.logout({ refreshToken: result.refreshToken });
      response.clearCookie(REFRESH_COOKIE, refreshCookieOptions());
      throw new UnauthorizedException('This sign-in page is only for administrator accounts.');
    }

    response.cookie(REFRESH_COOKIE, result.refreshToken, {
      ...refreshCookieOptions(),
      maxAge: refreshLifetimeMs(),
    });
    const { refreshToken: _refreshToken, ...publicResult } = result;
    return publicResult;
  }
}
