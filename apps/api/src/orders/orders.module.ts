import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CartModule } from "../cart/cart.module.js";
import { DeliveryPricingModule } from "../delivery-pricing/delivery-pricing.module.js";
import { OrdersController } from "./orders.controller.js";
import { DeliveryQuoteController } from "./delivery-quote.controller.js";
import { OrdersService } from "./orders.service.js";
import { CheckoutPricingGuardService } from "./checkout-pricing-guard.service.js";

@Module({
  imports: [AuthModule, CartModule, DeliveryPricingModule],
  controllers: [OrdersController, DeliveryQuoteController],
  providers: [OrdersService, CheckoutPricingGuardService],
  exports: [OrdersService, CheckoutPricingGuardService],
})
export class OrdersModule {}
