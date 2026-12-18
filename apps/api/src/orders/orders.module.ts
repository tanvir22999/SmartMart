import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { SellerModule } from '../seller/seller.module.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [AuthModule, SellerModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
