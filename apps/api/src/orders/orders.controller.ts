import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards, UsePipes, ValidationPipe } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { CheckoutDto } from './dto/checkout.dto.js';
import { OrdersService } from './orders.service.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('me/orders')
@UseGuards(AuthGuard, RolesGuard)
@Roles('CUSTOMER')
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @RateLimit('PROTECTED_GET')
  list(@Req() request: SignedInRequest) {
    return this.orders.listOrders(request.user.id);
  }

  @Get(':id')
  @RateLimit('PROTECTED_GET')
  get(@Req() request: SignedInRequest, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.orders.getOrder(request.user.id, id);
  }

  @Post('checkout')
  @RateLimit('USER_WRITE')
  checkout(@Req() request: SignedInRequest, @Body() dto: CheckoutDto) {
    return this.orders.checkout(request.user.id, dto);
  }
}
