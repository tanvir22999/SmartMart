import { Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { OrdersService } from './orders.service.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('seller/orders')
@UseGuards(AuthGuard, RolesGuard)
@Roles('BUSINESS')
export class SellerOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get('cod-summary')
  codSummary(@Req() request: SignedInRequest) {
    return this.orders.getCodSummary(request.user.id);
  }

  @Post(':id/cod-collection')
  collectCod(@Req() request: SignedInRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.collectCod(request.user.id, id);
  }
}
