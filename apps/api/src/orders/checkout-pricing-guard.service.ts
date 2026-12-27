import { BadRequestException, Injectable } from "@nestjs/common";
import { DeliveryPricingService } from "../delivery-pricing/delivery-pricing.service.js";

export interface CheckoutOrderCommand {
  shopId: string;
  branchId: string;
  distanceKm: number;
  branchActive: boolean;
  serverSubtotalBdt: number;
  quoteExpiresAt: string;
  clientDeliveryFeeBdt?: number;
  clientTotalPayableBdt?: number;
}

@Injectable()
export class CheckoutPricingGuardService {
  constructor(private readonly deliveryPricingService: DeliveryPricingService) {}

  verifyAndSnapshot(command: CheckoutOrderCommand, now: Date = new Date()) {
    const expiresAtMs = Date.parse(command.quoteExpiresAt);
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= now.getTime()) {
      throw new BadRequestException("Delivery quote has expired. Request a fresh quote.");
    }

    const authoritativeQuote = this.deliveryPricingService.calculateQuote(
      {
        shopId: command.shopId,
        branchId: command.branchId,
        distanceKm: command.distanceKm,
        subtotalBdt: command.serverSubtotalBdt,
        branchActive: command.branchActive,
      },
      now,
    );

    if (
      command.clientDeliveryFeeBdt !== undefined &&
      command.clientDeliveryFeeBdt !== authoritativeQuote.deliveryFee
    ) {
      throw new BadRequestException("Delivery fee mismatch detected.");
    }

    if (
      command.clientTotalPayableBdt !== undefined &&
      command.clientTotalPayableBdt !== authoritativeQuote.totalPayable
    ) {
      throw new BadRequestException("Order total mismatch detected.");
    }

    return {
      subtotalBdt: authoritativeQuote.subtotal,
      deliveryFeeBdt: authoritativeQuote.deliveryFee,
      discountBdt: authoritativeQuote.discount,
      totalPayableBdt: authoritativeQuote.totalPayable,
      quoteExpiresAt: authoritativeQuote.quoteExpiresAt,
      currency: authoritativeQuote.currency,
    };
  }
}
