import { Module } from "@nestjs/common";
import { DeliveryPricingModule } from "../delivery-pricing/delivery-pricing.module.js";
import { DeliveryQuoteController } from "./delivery-quote.controller.js";
import { CheckoutPricingGuardService } from "./checkout-pricing-guard.service.js";

@Module({
  imports: [DeliveryPricingModule],
  controllers: [DeliveryQuoteController],
  providers: [CheckoutPricingGuardService],
  exports: [CheckoutPricingGuardService],
})
export class OrdersModule {}
