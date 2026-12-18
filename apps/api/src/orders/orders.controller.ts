import { Controller, Get, Param, ParseIntPipe, ParseUUIDPipe, Post, Query, Req, UseGuards, UsePipes, ValidationPipe, Body } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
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
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.orders.listOrders(request.user.id, page, limit);
  }

  @Get(':id')
  detail(@Req() request: SignedInRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.getOrder(request.user.id, id);
  }
}
