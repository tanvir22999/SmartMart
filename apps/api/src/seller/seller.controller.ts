import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RegisterBusinessDto } from './dto/register-business.dto.js';
import { SellerService } from './seller.service.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('seller/business')
@UseGuards(AuthGuard, RolesGuard)
export class SellerController {
  constructor(private readonly seller: SellerService) {}

  /** Any signed-in user may register a business. */
  @Post()
  register(@Req() request: SignedInRequest, @Body() dto: RegisterBusinessDto) {
    return this.seller.registerBusiness(request.user.id, dto, request.ip);
  }

  @Get()
  @Roles('BUSINESS')
  mine(@Req() request: SignedInRequest) {
    return this.seller.getBusiness(request.user.id);
  }
}
