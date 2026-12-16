import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { SellerController } from './seller.controller.js';
import { SellerService } from './seller.service.js';
import { VerificationController } from './verification.controller.js';
import { VerificationService } from './verification.service.js';

@Module({
  imports: [AuthModule],
  controllers: [SellerController, VerificationController],
  providers: [SellerService, VerificationService],
})
export class SellerModule {}
