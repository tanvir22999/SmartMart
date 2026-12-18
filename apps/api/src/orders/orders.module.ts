import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { SellerModule } from '../seller/seller.module.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { SellerOrdersController } from './seller-orders.controller.js';

@Module({
  imports: [AuthModule, SellerModule],
  controllers: [OrdersController, SellerOrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
