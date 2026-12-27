export interface DeliveryQuoteInput {
  shopId: string;
  branchId: string;
  distanceKm: number;
  subtotalBdt: number;
  branchActive: boolean;
  baseFeeBdt?: number;
  ratePerKmBdt?: number;
  minFeeBdt?: number;
  maxFeeBdt?: number;
  freeDeliveryThresholdBdt?: number;
  quoteTtlMinutes?: number;
}

export interface DeliveryQuoteBreakdown {
  shopId: string;
  branchId: string;
  currency: "BDT";
  distanceKm: number;
  subtotal: number;
  baseFee: number;
  distanceFee: number;
  discount: number;
  deliveryFee: number;
  totalPayable: number;
  quoteExpiresAt: string;
}

export const DELIVERY_PRICING_CURRENCY = "BDT" as const;

export class DeliveryPricingService {
  private readonly defaultBaseFeeBdt = 40;
  private readonly defaultRatePerKmBdt = 10;
  private readonly defaultMinFeeBdt = 40;
  private readonly defaultMaxFeeBdt = 250;
  private readonly defaultFreeThresholdBdt = 2500;
  private readonly defaultQuoteTtlMinutes = 15;

  calculateQuote(input: DeliveryQuoteInput, now: Date = new Date()): DeliveryQuoteBreakdown {
    if (!input.branchActive) {
      throw new Error("Selected branch is inactive for delivery.");
    }
    if (!Number.isFinite(input.distanceKm) || input.distanceKm < 0) {
      throw new Error("Invalid delivery distance.");
    }
    if (!Number.isInteger(input.subtotalBdt) || input.subtotalBdt < 0) {
      throw new Error("Subtotal must be a non-negative integer in BDT.");
    }

    const baseFee = input.baseFeeBdt ?? this.defaultBaseFeeBdt;
    const ratePerKm = input.ratePerKmBdt ?? this.defaultRatePerKmBdt;
    const minFee = input.minFeeBdt ?? this.defaultMinFeeBdt;
    const maxFee = input.maxFeeBdt ?? this.defaultMaxFeeBdt;
    const freeThreshold = input.freeDeliveryThresholdBdt ?? this.defaultFreeThresholdBdt;
    const ttlMinutes = input.quoteTtlMinutes ?? this.defaultQuoteTtlMinutes;

    const billableKm = input.distanceKm === 0 ? 0 : Math.ceil(input.distanceKm);
    const distanceFee = billableKm * ratePerKm;
    const rawFee = Math.min(maxFee, Math.max(minFee, baseFee + distanceFee));

    const qualifiesFreeDelivery = input.subtotalBdt >= freeThreshold;
    const discount = qualifiesFreeDelivery ? rawFee : 0;
    const deliveryFee = rawFee - discount;
    const totalPayable = input.subtotalBdt + deliveryFee;

    const quoteExpiresAt = new Date(now.getTime() + ttlMinutes * 60_000).toISOString();

    return {
      shopId: input.shopId,
      branchId: input.branchId,
      currency: "BDT",
      distanceKm: Number(input.distanceKm.toFixed(2)),
      subtotal: input.subtotalBdt,
      baseFee,
      distanceFee,
      discount,
      deliveryFee,
      totalPayable,
      quoteExpiresAt,
    };
  }
}
