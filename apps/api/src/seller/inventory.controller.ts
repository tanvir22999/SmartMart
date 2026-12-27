import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import {
  AdjustStockDto,
  InventoryQueryDto,
  StockMovementQueryDto,
  UpdateLowStockThresholdDto,
  WriteOffStockDto,
} from './dto/inventory.dto.js';
import { InventoryService } from './inventory.service.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('seller/inventory')
@UseGuards(AuthGuard, RolesGuard)
@Roles('BUSINESS')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get()
  @RateLimit('PROTECTED_GET')
  list(@Req() req: SignedInRequest, @Query() query: InventoryQueryDto) {
    return this.inventory.list(req.user.id, query);
  }

  @Post('adjust')
  @RateLimit('USER_WRITE')
  adjust(@Req() req: SignedInRequest, @Body() dto: AdjustStockDto) {
    return this.inventory.adjust(req.user.id, dto);
  }

  @Post('write-off')
  @RateLimit('USER_WRITE')
  writeOff(@Req() req: SignedInRequest, @Body() dto: WriteOffStockDto) {
    return this.inventory.writeOff(req.user.id, dto);
  }

  @Patch(':inventoryId/threshold')
  @RateLimit('USER_WRITE')
  updateThreshold(
    @Req() req: SignedInRequest,
    @Param('inventoryId', ParseUUIDPipe) inventoryId: string,
    @Body() dto: UpdateLowStockThresholdDto,
  ) {
    return this.inventory.updateThreshold(req.user.id, inventoryId, dto.threshold);
  }

  @Get(':inventoryId/movements/export')
  @RateLimit('PROTECTED_GET')
  exportMovements(
    @Req() req: SignedInRequest,
    @Param('inventoryId', ParseUUIDPipe) inventoryId: string,
    @Query() query: StockMovementQueryDto,
  ) {
    return this.inventory.exportMovements(req.user.id, inventoryId, query);
  }

  @Get(':inventoryId/movements')
  @RateLimit('PROTECTED_GET')
  movements(
    @Req() req: SignedInRequest,
    @Param('inventoryId', ParseUUIDPipe) inventoryId: string,
    @Query() query: StockMovementQueryDto,
  ) {
    return this.inventory.movements(req.user.id, inventoryId, query);
  }
}
