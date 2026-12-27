import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CreateOfflineSaleDto, ListOfflineSalesQueryDto, VoidOfflineSaleDto } from './dto/offline-sale.dto.js';
import { OfflineSalesService } from './offline-sales.service.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('seller/inventory/offline-sales')
@UseGuards(AuthGuard, RolesGuard)
@Roles('BUSINESS')
export class OfflineSalesController {
  constructor(private readonly sales: OfflineSalesService) {}

  @Get()
  @RateLimit('PROTECTED_GET')
  list(@Req() req: SignedInRequest, @Query() query: ListOfflineSalesQueryDto) {
    return this.sales.list(req.user.id, query);
  }

  @Patch(':saleId/void')
  @RateLimit('USER_WRITE')
  voidSale(@Req() req: SignedInRequest, @Param('saleId', ParseUUIDPipe) saleId: string, @Body() dto: VoidOfflineSaleDto) {
    return this.sales.voidSale(req.user.id, saleId, dto.reason);
  }

  @Post()
  @RateLimit('USER_WRITE')
  record(@Req() req: SignedInRequest, @Body() dto: CreateOfflineSaleDto) {
    return this.sales.record(req.user.id, dto);
  }
}
