import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import {
  EnableAdminMfaDto,
  SetupAdminMfaDto,
  VerifyAdminMfaDto,
} from './dto/admin-mfa.dto.js';
import { AdminMfaService } from './admin-mfa.service.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

type AdminRequest = Request & {
  user: { id: string };
  sessionId?: string;
};

@Controller('admin/auth/mfa')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMIN')
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class AdminMfaController {
  constructor(private readonly adminMfa: AdminMfaService) {}

  @Get('status')
  @RateLimit('PROTECTED_GET')
  status(@Req() request: AdminRequest) {
    return this.adminMfa.status(request.user.id);
  }

  @Post('setup')
  @RateLimit('USER_WRITE')
  setup(@Req() request: AdminRequest, @Body() dto: SetupAdminMfaDto) {
    return this.adminMfa.setup(request.user.id, dto.password);
  }

  @Post('enable')
  @RateLimit('USER_WRITE')
  @HttpCode(HttpStatus.OK)
  enable(@Req() request: AdminRequest, @Body() dto: EnableAdminMfaDto) {
    const sessionId = request.sessionId;
    if (!sessionId) throw new UnauthorizedException('Admin session is missing.');
    return this.adminMfa.enable(request.user.id, sessionId, dto.code, request.ip);
  }

  @Post('verify')
  @RateLimit('USER_WRITE')
  @HttpCode(HttpStatus.OK)
  verify(@Req() request: AdminRequest, @Body() dto: VerifyAdminMfaDto) {
    const sessionId = request.sessionId;
    if (!sessionId) throw new UnauthorizedException('Admin session is missing.');
    return this.adminMfa.verifySession(request.user.id, sessionId, dto.code, request.ip);
  }
}
