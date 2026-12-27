import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { SellerService } from './seller.service.js';
import { UpdateBranchLocationDto } from './dto/update-branch-location.dto.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

type SignedInRequest = Request & { user: { id: string } };

/** SRS §8.4.7: PATCH /seller/branches/{id}. */
@Controller('seller/branches')
@UseGuards(AuthGuard, RolesGuard)
export class SellerBranchesController {
  constructor(private readonly seller: SellerService) {}

  @Patch(':branchId')
  @RateLimit('USER_WRITE')
  @Roles('BUSINESS')
  updateLocation(
    @Req() request: SignedInRequest,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Body() dto: UpdateBranchLocationDto,
  ) {
    return this.seller.updateBranchLocation(request.user.id, branchId, dto);
  }
}
