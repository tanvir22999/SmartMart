import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Get,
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
import { RegisterDto } from './dto/register.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { ResendOtpDto } from './dto/resend-otp.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { LogoutDto } from './dto/logout.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { AuthGuard } from './auth.guard.js';
import { RolesGuard } from './roles.guard.js';
import { Roles } from './decorators/roles.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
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
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }))
  resendOtp(@Body() dto: ResendOtpDto) {
    return this.authService.resendOtp(dto);
  }

  @Post('login')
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
      ipAddress: request.ip,
    });
    const { refreshToken, ...publicResult } = result;
    this.setRefreshCookie(response, refreshToken);
    return publicResult;
  }
  @Post('logout')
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
  @Get('me')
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
  @Get('admin-test')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN')
  adminTest() {
    return {
      message: 'Admin access granted.',
    };
  }
}






