import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { DeliveryPricingService } from "../delivery-pricing/delivery-pricing.service.js";
import { CheckoutPricingGuardService } from "./checkout-pricing-guard.service.js";

describe("CheckoutPricingGuardService", () => {
  const pricingService = new DeliveryPricingService();
  const guard = new CheckoutPricingGuardService(pricingService);
  const now = new Date("2026-12-26T13:30:00.000Z");

  const baseCommand = {
    shopId: "shop-1",
    branchId: "branch-1",
    distanceKm: 4.2,
    branchActive: true,
    serverSubtotalBdt: 1450,
    quoteExpiresAt: "2026-12-26T13:45:00.000Z",
  };

  it("returns server-authoritative snapshot when quote is valid and matching", () => {
    const snapshot = guard.verifyAndSnapshot(
      {
        ...baseCommand,
        clientDeliveryFeeBdt: 90,
        clientTotalPayableBdt: 1540,
      },
      now,
    );

    expect(snapshot).toEqual({
      subtotalBdt: 1450,
      deliveryFeeBdt: 90,
      discountBdt: 0,
      totalPayableBdt: 1540,
      quoteExpiresAt: "2026-12-26T13:45:00.000Z",
      currency: "BDT",
    });
  });

  it("rejects expired or malformed quoteExpiresAt", () => {
    expect(() =>
      guard.verifyAndSnapshot(
        {
          ...baseCommand,
          quoteExpiresAt: "2026-12-26T13:30:00.000Z",
        },
        now,
      ),
    ).toThrow(BadRequestException);

    expect(() =>
      guard.verifyAndSnapshot(
        {
          ...baseCommand,
          quoteExpiresAt: "not-a-timestamp",
        },
        now,
      ),
    ).toThrow(BadRequestException);
  });

  it("rejects client-supplied deliveryFee tampering", () => {
    expect(() =>
      guard.verifyAndSnapshot(
        {
          ...baseCommand,
          clientDeliveryFeeBdt: 40,
          clientTotalPayableBdt: 1490,
        },
        now,
      ),
    ).toThrow(/Delivery fee mismatch detected/i);
  });

  it("rejects totalPayable mismatch even when deliveryFee matches", () => {
    expect(() =>
      guard.verifyAndSnapshot(
        {
          ...baseCommand,
          clientDeliveryFeeBdt: 90,
          clientTotalPayableBdt: 1500,
        },
        now,
      ),
    ).toThrow(/Order total mismatch detected/i);
  });
});
