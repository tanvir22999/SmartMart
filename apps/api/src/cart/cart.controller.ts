import {
  Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch,
  Post, Query, Req, UseGuards, UsePipes, ValidationPipe,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { AddCartItemDto, GetCartQueryDto, UpdateCartItemDto } from './dto/cart.dto.js';
import { CartService } from './cart.service.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('me/cart')
@UseGuards(AuthGuard, RolesGuard)
@Roles('CUSTOMER')
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  @RateLimit('PROTECTED_GET')
  get(@Req() request: SignedInRequest, @Query() query: GetCartQueryDto) {
    return this.cart.getCart(request.user.id, { addressId: query.addressId });
  }

  @Post('items')
  @RateLimit('USER_WRITE')
  add(@Req() request: SignedInRequest, @Body() dto: AddCartItemDto) {
    return this.cart.addItem(request.user.id, dto);
  }

  @Patch('items/:id')
  @RateLimit('USER_WRITE')
  update(
    @Req() request: SignedInRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.cart.updateItem(request.user.id, id, dto);
  }

  @Delete('items/:id')
  @RateLimit('USER_WRITE')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Req() request: SignedInRequest, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.cart.removeItem(request.user.id, id);
  }
}
