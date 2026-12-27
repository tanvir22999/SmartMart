import { Module } from "@nestjs/common";
import { DeliveryPricingService } from "./delivery-pricing.service.js";

@Module({
  providers: [DeliveryPricingService],
  exports: [DeliveryPricingService],
})
export class DeliveryPricingModule {}
