import { RateLimit } from '../auth/rate-limit.decorator.js';
import { BadRequestException, Body, Controller, Post } from "@nestjs/common";
import { DeliveryPricingService } from "../delivery-pricing/delivery-pricing.service.js";
import type { DeliveryQuoteBreakdown } from "../delivery-pricing/delivery-pricing.dto.js";

export interface CreateDeliveryQuoteRequest {
  shopId: string;
  branchId: string;
  distanceKm: number;
  subtotalBdt: number;
  branchActive: boolean;
}

@Controller("orders")
export class DeliveryQuoteController {
  constructor(private readonly deliveryPricingService: DeliveryPricingService) {}

  @RateLimit('PUBLIC_READ')
  @Post("delivery-quote")
  createQuote(@Body() body: CreateDeliveryQuoteRequest): DeliveryQuoteBreakdown {
    try {
      return this.deliveryPricingService.calculateQuote({
        shopId: body.shopId,
        branchId: body.branchId,
        distanceKm: body.distanceKm,
        subtotalBdt: body.subtotalBdt,
        branchActive: body.branchActive,
      });
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Unable to calculate delivery quote.",
      );
    }
  }
}
