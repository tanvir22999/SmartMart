import { Prisma } from '../generated/prisma/client.js';

export type ListingPriceWindow = {
  regularPrice: Prisma.Decimal;
  salePrice: Prisma.Decimal | null;
  saleStarts: Date | null;
  saleEnds: Date | null;
};

/**
 * A promotional sale is active when salePrice is set and `now` lies within
 * [saleStarts, saleEnds) (null bounds are open-ended).
 */
export function isSaleLive(
  listing: Pick<ListingPriceWindow, 'salePrice' | 'saleStarts' | 'saleEnds'>,
  now = new Date(),
): boolean {
  return (
    listing.salePrice !== null &&
    (listing.saleStarts === null || listing.saleStarts <= now) &&
    (listing.saleEnds === null || listing.saleEnds > now)
  );
}

/**
 * Resolves the effective unit price for a specific branch inventory record:
 * 1. Branch-specific Inventory.priceOverride (FR-ADD-005), when present.
 * 2. Listing.salePrice only while the sale window is live (FR-SEL-021).
 * 3. Listing.regularPrice otherwise.
 */
export function effectiveUnitPrice(
  listing: ListingPriceWindow,
  priceOverride?: Prisma.Decimal | null,
  now = new Date(),
): Prisma.Decimal {
  if (priceOverride !== null && priceOverride !== undefined) {
    return priceOverride;
  }
  return isSaleLive(listing, now) ? listing.salePrice! : listing.regularPrice;
}
