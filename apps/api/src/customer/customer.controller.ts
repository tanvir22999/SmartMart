import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { CustomerService } from './customer.service.js';
import { UpdateCustomerProfileDto } from './dto/update-customer-profile.dto.js';
import { RequestContactChangeDto } from './dto/request-contact-change.dto.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('customer/profile')
@UseGuards(AuthGuard, RolesGuard)
@Roles('CUSTOMER')
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class CustomerController {
  constructor(private readonly customer: CustomerService) {}

  @Get()
  @RateLimit('PROTECTED_GET')
  get(@Req() request: SignedInRequest) {
    return this.customer.getProfile(request.user.id);
  }

  @Patch()
  @RateLimit('USER_WRITE')
  update(@Req() request: SignedInRequest, @Body() dto: UpdateCustomerProfileDto) {
    return this.customer.updateProfile(request.user.id, dto, request.ip);
  }

  @Post('contact-change')
  @RateLimit('USER_WRITE')
  requestContactChange(@Req() request: SignedInRequest, @Body() dto: RequestContactChangeDto) {
    return this.customer.requestContactChange(request.user.id, dto);
  }
}
