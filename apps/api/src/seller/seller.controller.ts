import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RegisterBusinessDto } from './dto/register-business.dto.js';
import { UpdateBranchScheduleDto } from './dto/update-branch-schedule.dto.js';
import { UpdateBranchDeliverySettingsDto } from './dto/update-branch-delivery-settings.dto.js';
import { SellerService } from './seller.service.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('seller/business')
@UseGuards(AuthGuard, RolesGuard)
export class SellerController {
  constructor(private readonly seller: SellerService) {}

  /** Any signed-in user may register a business. */
  @Post()
  @RateLimit('USER_WRITE')
  register(@Req() request: SignedInRequest, @Body() dto: RegisterBusinessDto) {
    return this.seller.registerBusiness(request.user.id, dto, request.ip);
  }

  @Get('dashboard')
  @RateLimit('PROTECTED_GET')
  @Roles('BUSINESS')
  dashboard(@Req() request: SignedInRequest) {
    return this.seller.getDashboard(request.user.id);
  }

  @Get()
  @RateLimit('PROTECTED_GET')
  @Roles('BUSINESS')
  mine(@Req() request: SignedInRequest) {
    return this.seller.getBusiness(request.user.id);
  }

  @Patch('branches/:branchId/schedule')
  @RateLimit('USER_WRITE')
  @Roles('BUSINESS')
  updateBranchSchedule(
    @Req() request: SignedInRequest,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Body() dto: UpdateBranchScheduleDto,
  ) {
    return this.seller.updateBranchSchedule(request.user.id, branchId, dto);
  }

  @Get('branches/:branchId/delivery-settings')
  @RateLimit('PROTECTED_GET')
  @Roles('BUSINESS')
  deliverySettings(
    @Req() request: SignedInRequest,
    @Param('branchId', ParseUUIDPipe) branchId: string,
  ) {
    return this.seller.getBranchDeliverySettings(request.user.id, branchId);
  }

  @Patch('branches/:branchId/delivery-settings')
  @RateLimit('USER_WRITE')
  @Roles('BUSINESS')
  updateDeliverySettings(
    @Req() request: SignedInRequest,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Body() dto: UpdateBranchDeliverySettingsDto,
  ) {
    return this.seller.updateBranchDeliverySettings(request.user.id, branchId, dto);
  }

}
