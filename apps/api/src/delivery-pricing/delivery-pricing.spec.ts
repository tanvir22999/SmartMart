import { describe, expect, it } from "vitest";
import { DeliveryPricingService } from "./delivery-pricing.service.js";

describe("DeliveryPricingService", () => {
  const service = new DeliveryPricingService();
  const baseTime = new Date("2026-12-26T13:30:00.000Z");

  it("calculates distance fee with ceil rounding and min cap", () => {
    const quote = service.calculateQuote(
      {
        shopId: "shop-1",
        branchId: "branch-1",
        distanceKm: 4.2,
        subtotalBdt: 1450,
        branchActive: true,
      },
      baseTime,
    );

    expect(quote.baseFee).toBe(40);
    expect(quote.distanceFee).toBe(50);
    expect(quote.deliveryFee).toBe(90);
    expect(quote.totalPayable).toBe(1540);
    expect(quote.quoteExpiresAt).toBe("2026-12-26T13:45:00.000Z");
  });

  it("applies max cap for long distances", () => {
    const quote = service.calculateQuote(
      {
        shopId: "shop-1",
        branchId: "branch-1",
        distanceKm: 40,
        subtotalBdt: 1000,
        branchActive: true,
      },
      baseTime,
    );

    expect(quote.deliveryFee).toBe(250);
    expect(quote.totalPayable).toBe(1250);
  });

  it("waives delivery fee at free-delivery threshold", () => {
    const quote = service.calculateQuote(
      {
        shopId: "shop-1",
        branchId: "branch-1",
        distanceKm: 6,
        subtotalBdt: 2500,
        branchActive: true,
      },
      baseTime,
    );

    expect(quote.discount).toBe(100);
    expect(quote.deliveryFee).toBe(0);
    expect(quote.totalPayable).toBe(2500);
  });

  it("rejects inactive branches and negative distances", () => {
    expect(() =>
      service.calculateQuote({
        shopId: "shop-1",
        branchId: "branch-1",
        distanceKm: 2,
        subtotalBdt: 500,
        branchActive: false,
      }),
    ).toThrow();

    expect(() =>
      service.calculateQuote({
        shopId: "shop-1",
        branchId: "branch-1",
        distanceKm: -1,
        subtotalBdt: 500,
        branchActive: true,
      }),
    ).toThrow();
  });
});
