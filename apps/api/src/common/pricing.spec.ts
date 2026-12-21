import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { effectiveUnitPrice, isSaleLive } from './pricing.js';

const baseListing = {
  regularPrice: new Prisma.Decimal('100.00'),
  salePrice: new Prisma.Decimal('80.00'),
  saleStarts: null as Date | null,
  saleEnds: null as Date | null,
};

describe('effectiveUnitPrice (FR-ADD-005, FR-SEL-021)', () => {
  const now = new Date('2026-12-19T12:00:00.000Z');
  const before = new Date('2026-12-19T11:59:59.999Z');
  const after = new Date('2026-12-19T12:00:00.001Z');

  it('uses salePrice when both sale boundaries are null', () => {
    expect(isSaleLive(baseListing, now)).toBe(true);
    expect(effectiveUnitPrice(baseListing, null, now)).toEqual(new Prisma.Decimal('80.00'));
  });

  it('falls back to regularPrice when salePrice is null', () => {
    const listing = { ...baseListing, salePrice: null };
    expect(isSaleLive(listing, now)).toBe(false);
    expect(effectiveUnitPrice(listing, null, now)).toEqual(new Prisma.Decimal('100.00'));
  });

  it('treats saleStarts as inclusive (live exactly at start, inactive before)', () => {
    const listing = { ...baseListing, saleStarts: now, saleEnds: null };
    expect(isSaleLive(listing, before)).toBe(false);
    expect(effectiveUnitPrice(listing, null, before)).toEqual(new Prisma.Decimal('100.00'));
    expect(isSaleLive(listing, now)).toBe(true);
    expect(effectiveUnitPrice(listing, null, now)).toEqual(new Prisma.Decimal('80.00'));
  });

  it('treats saleEnds as exclusive (live before end, expired exactly at end)', () => {
    const listing = { ...baseListing, saleStarts: null, saleEnds: now };
    expect(isSaleLive(listing, before)).toBe(true);
    expect(effectiveUnitPrice(listing, null, before)).toEqual(new Prisma.Decimal('80.00'));
    expect(isSaleLive(listing, now)).toBe(false);
    expect(effectiveUnitPrice(listing, null, now)).toEqual(new Prisma.Decimal('100.00'));
    expect(isSaleLive(listing, after)).toBe(false);
  });

  it('returns regularPrice for future and expired sale windows', () => {
    const future = {
      ...baseListing,
      saleStarts: new Date('2026-12-20T00:00:00.000Z'),
      saleEnds: new Date('2026-12-25T00:00:00.000Z'),
    };
    const expired = {
      ...baseListing,
      saleStarts: new Date('2026-12-01T00:00:00.000Z'),
      saleEnds: new Date('2026-12-10T00:00:00.000Z'),
    };
    expect(effectiveUnitPrice(future, null, now)).toEqual(new Prisma.Decimal('100.00'));
    expect(effectiveUnitPrice(expired, null, now)).toEqual(new Prisma.Decimal('100.00'));
  });

  it('gives branch priceOverride precedence over live, expired, future, and missing sales', () => {
    const override = new Prisma.Decimal('92.50');
    const expired = {
      ...baseListing,
      saleStarts: new Date('2026-12-01T00:00:00.000Z'),
      saleEnds: new Date('2026-12-10T00:00:00.000Z'),
    };
    const future = {
      ...baseListing,
      saleStarts: new Date('2026-12-20T00:00:00.000Z'),
      saleEnds: new Date('2026-12-25T00:00:00.000Z'),
    };
    const noSale = { ...baseListing, salePrice: null };

    expect(effectiveUnitPrice(baseListing, override, now)).toEqual(override);
    expect(effectiveUnitPrice(expired, override, now)).toEqual(override);
    expect(effectiveUnitPrice(future, override, now)).toEqual(override);
    expect(effectiveUnitPrice(noSale, override, now)).toEqual(override);
  });

  it('keeps overrides isolated per inventory argument', () => {
    const branchAPrice = effectiveUnitPrice(baseListing, new Prisma.Decimal('75.00'), now);
    const branchBPrice = effectiveUnitPrice(baseListing, null, now);
    const branchCPrice = effectiveUnitPrice(baseListing, new Prisma.Decimal('110.00'), now);

    expect(branchAPrice).toEqual(new Prisma.Decimal('75.00'));
    expect(branchBPrice).toEqual(new Prisma.Decimal('80.00'));
    expect(branchCPrice).toEqual(new Prisma.Decimal('110.00'));
  });
});
