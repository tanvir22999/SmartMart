import {
  Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Req,
  UseGuards, UsePipes, ValidationPipe,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { CustomerService } from './customer.service.js';
import { CreateCustomerAddressDto, UpdateCustomerAddressDto } from './dto/customer-address.dto.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('me/addresses')
@UseGuards(AuthGuard, RolesGuard)
@Roles('CUSTOMER')
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class CustomerAddressesController {
  constructor(private readonly customer: CustomerService) {}

  @Get()
  @RateLimit('PROTECTED_GET')
  async list(@Req() request: SignedInRequest) {
    return { items: await this.customer.listAddresses(request.user.id) };
  }

  @Post()
  @RateLimit('USER_WRITE')
  create(@Req() request: SignedInRequest, @Body() dto: CreateCustomerAddressDto) {
    return this.customer.createAddress(request.user.id, dto, request.ip);
  }

  @Patch(':id')
  @RateLimit('USER_WRITE')
  update(@Req() request: SignedInRequest, @Param('id') id: string, @Body() dto: UpdateCustomerAddressDto) {
    return this.customer.updateAddress(request.user.id, id, dto, request.ip);
  }

  @Delete(':id')
  @RateLimit('USER_WRITE')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Req() request: SignedInRequest, @Param('id') id: string) {
    return this.customer.deleteAddress(request.user.id, id, request.ip);
  }
}
