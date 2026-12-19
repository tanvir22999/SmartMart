import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { AdminMfaGuard } from './admin-mfa.guard.js';
import { AdminVerificationsService } from './admin-verifications.service.js';
import { VerificationDecisionDto } from './dto/verification-decision.dto.js';
import { VerificationQueueDto } from './dto/verification-queue.dto.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('admin/verifications')
@UseGuards(AuthGuard, RolesGuard, AdminMfaGuard)
@Roles('ADMIN')
export class AdminVerificationsController {
  constructor(private readonly verifications: AdminVerificationsService) {}

  @Get()
  queue(@Query() query: VerificationQueueDto) {
    return this.verifications.queue(query);
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.verifications.detail(id);
  }

  @Get(':id/documents/:documentId/link')
  documentLink(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Req() request: SignedInRequest,
  ) {
    return this.verifications.documentLink(
      id,
      documentId,
      request.user.id,
      request.ip,
    );
  }

  @Post(':id/decision')
  @HttpCode(HttpStatus.OK)
  decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerificationDecisionDto,
    @Req() request: SignedInRequest,
  ) {
    return this.verifications.decide(id, dto, request.user.id, request.ip);
  }
}
