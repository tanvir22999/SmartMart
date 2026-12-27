import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { SubmitVerificationDto } from './dto/submit-verification.dto.js';
import { VerificationService } from './verification.service.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('seller/verification')
@UseGuards(AuthGuard, RolesGuard)
@Roles('BUSINESS')
export class VerificationController {
  constructor(private readonly verification: VerificationService) {}

  @Post()
  @RateLimit('USER_WRITE')
  @HttpCode(HttpStatus.ACCEPTED)
  submit(
    @Req() request: SignedInRequest,
    @Body() dto: SubmitVerificationDto,
  ) {
    return this.verification.submit(request.user.id, dto);
  }

  @Get()
  @RateLimit('PROTECTED_GET')
  status(@Req() request: SignedInRequest) {
    return this.verification.latest(request.user.id);
  }
}
