import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards, UsePipes, ValidationPipe } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { CancelSellerOrderDto } from './dto/cancel-seller-order.dto.js';
import { OrdersService } from './orders.service.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('me/orders')
@UseGuards(AuthGuard, RolesGuard)
@Roles('CUSTOMER')
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  checkout(@Req() request: SignedInRequest, @Body() dto: CreateOrderDto) {
    return this.orders.checkout(request.user.id, dto);
  }

  @Get()
  history(
    @Req() request: SignedInRequest,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.orders.listOrders(
      request.user.id,
      page === undefined ? 1 : Number(page),
      limit === undefined ? 20 : Number(limit),
      { status, from, to },
    );
  }

  @Get(':id')
  detail(@Req() request: SignedInRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.getOrder(request.user.id, id);
  }

  @Post(':id/seller-orders/:sellerOrderId/cancel')
  cancelSellerOrder(
    @Req() request: SignedInRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('sellerOrderId', ParseUUIDPipe) sellerOrderId: string,
    @Body() dto: CancelSellerOrderDto,
  ) {
    return this.orders.cancelSellerOrder(request.user.id, id, sellerOrderId, dto.reason);
  }
}
