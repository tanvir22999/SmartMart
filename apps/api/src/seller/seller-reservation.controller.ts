import {
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { InventoryReservationService } from './reservation.service.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('seller/inventory/reservations')
@UseGuards(AuthGuard, RolesGuard)
@Roles('BUSINESS')
export class SellerReservationController {
  constructor(private readonly reservations: InventoryReservationService) {}

  @Post(':reservationId/fulfill')
  @RateLimit('USER_WRITE')
  fulfill(
    @Req() req: SignedInRequest,
    @Param('reservationId', ParseUUIDPipe) reservationId: string,
  ) {
    return this.reservations.fulfill(req.user.id, reservationId);
  }
}
