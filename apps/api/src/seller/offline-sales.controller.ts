import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CreateOfflineSaleDto } from './dto/offline-sale.dto.js';
import { OfflineSalesService } from './offline-sales.service.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('seller/inventory/offline-sales')
@UseGuards(AuthGuard, RolesGuard)
@Roles('BUSINESS')
export class OfflineSalesController {
  constructor(private readonly sales: OfflineSalesService) {}

  @Post()
  record(@Req() req: SignedInRequest, @Body() dto: CreateOfflineSaleDto) {
    return this.sales.record(req.user.id, dto);
  }
}
