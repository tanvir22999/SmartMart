import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { SellerController } from './seller.controller.js';
import { SellerBranchesController } from './seller-branches.controller.js';
import { SellerService } from './seller.service.js';
import { ListingsController } from './listings.controller.js';
import { ListingsService } from './listings.service.js';
import { VerificationController } from './verification.controller.js';
import { VerificationService } from './verification.service.js';
import { InventoryController } from './inventory.controller.js';
import { InventoryService } from './inventory.service.js';
import { InventoryReservationService } from './reservation.service.js';
import { InventoryReservationController } from './reservation.controller.js';
import { SellerReservationController } from './seller-reservation.controller.js';
import { OfflineSalesController } from './offline-sales.controller.js';
import { OfflineSalesService } from './offline-sales.service.js';

@Module({
  imports: [AuthModule],
  controllers: [SellerController, SellerBranchesController, VerificationController, ListingsController, InventoryController, InventoryReservationController, SellerReservationController, OfflineSalesController],
  providers: [SellerService, VerificationService, ListingsService, InventoryService, InventoryReservationService, OfflineSalesService],
})
export class SellerModule {}
