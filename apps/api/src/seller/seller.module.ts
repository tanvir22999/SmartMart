import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { SellerController } from './seller.controller.js';
import { SellerService } from './seller.service.js';
import { ListingsController } from './listings.controller.js';
import { ListingsService } from './listings.service.js';
import { VerificationController } from './verification.controller.js';
import { VerificationService } from './verification.service.js';

@Module({
  imports: [AuthModule],
  controllers: [SellerController, VerificationController, ListingsController],
  providers: [SellerService, VerificationService, ListingsService],
})
export class SellerModule {}
