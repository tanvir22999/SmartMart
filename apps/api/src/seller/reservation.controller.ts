import {
  Body,
  Controller,
  Delete,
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
import { CreateInventoryReservationDto } from './dto/reservation.dto.js';
import { InventoryReservationService } from './reservation.service.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('inventory/reservations')
@UseGuards(AuthGuard, RolesGuard)
@Roles('CUSTOMER')
export class InventoryReservationController {
  constructor(private readonly reservations: InventoryReservationService) {}

  @Post()
  @RateLimit('USER_WRITE')
  reserve(@Req() req: SignedInRequest, @Body() dto: CreateInventoryReservationDto) {
    return this.reservations.reserve(req.user.id, dto.inventoryId, dto.quantity, dto.reference);
  }

  @Delete(':reservationId')
  @RateLimit('USER_WRITE')
  release(
    @Req() req: SignedInRequest,
    @Param('reservationId', ParseUUIDPipe) reservationId: string,
  ) {
    return this.reservations.release(req.user.id, reservationId);
  }
}
