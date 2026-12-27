import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Get,
  Delete,
  Param,
  ParseUUIDPipe,
  UsePipes,
  ValidationPipe,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  readRefreshCookie,
  REFRESH_COOKIE,
  refreshCookieOptions,
  refreshLifetimeMs,
} from './refresh-cookie.js';
import { AuthService } from './auth.service.js';
import { PasswordService } from './password.service.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { ResendOtpDto } from './dto/resend-otp.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { LogoutDto } from './dto/logout.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { AuthGuard } from './auth.guard.js';
import { RateLimit } from './rate-limit.decorator.js';
import { normalizeClientIp } from './rate-limit.guard.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly passwordService: PasswordService,
  ) {}

  @Post('register')
  @RateLimit('EXEMPT')
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }))
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('verify-otp')
  @RateLimit('EXEMPT')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }))
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto);
  }

  @Post('resend-otp')
  @RateLimit('EXEMPT')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }))
  resendOtp(
    @Body() dto: ResendOtpDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.authService.resendOtp(dto, {
      onRetryAfter: (seconds) => response.setHeader('Retry-After', String(seconds)),
    });
  }

  @Post('login')
  @RateLimit('EXEMPT')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }))
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(dto, {
      userAgent: request.headers['user-agent'],
      ipAddress: normalizeClientIp(request.ip) ?? undefined,
      onRetryAfter: (seconds) => response.setHeader('Retry-After', String(seconds)),
    });
    const { refreshToken, ...publicResult } = result;
    this.setRefreshCookie(response, refreshToken);
    return publicResult;
  }
  @Post('logout')
  @RateLimit('EXEMPT')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }))
  async logout(
    @Body() dto: LogoutDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = readRefreshCookie(request) ?? dto?.refreshToken;
    response.clearCookie(REFRESH_COOKIE, refreshCookieOptions());
    if (!refreshToken) {
      return { message: 'Logout successful. Session revoked.' };
    }
    return this.authService.logout({ refreshToken });
  }
  @Post('password/forgot')
  @RateLimit('EXEMPT')
  @HttpCode(HttpStatus.ACCEPTED)
  @UsePipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }))
  forgotPassword(
    @Body() dto: ForgotPasswordDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.passwordService.requestReset(dto, {
      ipAddress: normalizeClientIp(request.ip) ?? undefined,
      onRetryAfter: (seconds) => response.setHeader('Retry-After', String(seconds)),
    });
  }

  @Post('password/reset')
  @RateLimit('EXEMPT')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }))
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.passwordService.resetPassword(dto, {
      ipAddress: normalizeClientIp(request.ip) ?? undefined,
      onRetryAfter: (seconds) => response.setHeader('Retry-After', String(seconds)),
    });
  }

  @Post('password/change')
  @RateLimit('USER_WRITE')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }))
  changePassword(@Body() dto: ChangePasswordDto, @Req() request: Request) {
    const { id, sessionId } = this.currentSession(request);
    return this.passwordService.changePassword(id, sessionId, dto);
  }

  @Get('sessions')
  @RateLimit('PROTECTED_GET')
  @UseGuards(AuthGuard)
  listSessions(@Req() request: Request) {
    const { id, sessionId } = this.currentSession(request);
    return this.passwordService.listSessions(id, sessionId);
  }

  @Delete('sessions/:id')
  @RateLimit('USER_WRITE')
  @UseGuards(AuthGuard)
  revokeSession(
    @Param('id', new ParseUUIDPipe()) sessionId: string,
    @Req() request: Request,
  ) {
    return this.passwordService.revokeSession(this.currentSession(request).id, sessionId);
  }

  private currentSession(request: Request) {
    const { user, sessionId } = request as Request & {
      user?: { id: string };
      sessionId?: string;
    };
    if (!user || !sessionId) throw new UnauthorizedException('Session is invalid or revoked.');
    return { id: user.id, sessionId };
  }

  @Get('me')
  @RateLimit('PROTECTED_GET')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  me(@Req() request: Request) {
    return {
      message: 'Authenticated user profile.',
      user: (request as Request & {
        user?: {
          id: string;
          name: string;
          email: string | null;
          phone: string | null;
          roles: string[];
        };
      }).user,
    };
  }
  @Post('refresh')
  @RateLimit('EXEMPT')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
    dto: RefreshTokenDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const incomingRefreshToken = readRefreshCookie(request) ?? dto?.refreshToken;
    if (!incomingRefreshToken) {
      throw new UnauthorizedException('Refresh token is required.');
    }
    try {
      const result = await this.authService.refresh({ refreshToken: incomingRefreshToken });
      const { refreshToken: rotatedRefreshToken, ...publicResult } = result;
      this.setRefreshCookie(response, rotatedRefreshToken);
      return publicResult;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        response.clearCookie(REFRESH_COOKIE, refreshCookieOptions());
      }
      throw error;
    }
  }
  private setRefreshCookie(response: Response, token: string) {
    response.cookie(REFRESH_COOKIE, token, {
      ...refreshCookieOptions(),
      maxAge: refreshLifetimeMs(),
    });
  }
}
