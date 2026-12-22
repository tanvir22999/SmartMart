import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { effectivePrice } from './public-catalogue.service.js';

describe('FR-SEL-021 effective price windows', () => {
  const regularPrice = new Prisma.Decimal('1000.00');
  const salePrice = new Prisma.Decimal('900.00');
  const starts = new Date('2026-12-21T10:00:00.000Z');
  const ends = new Date('2026-12-21T12:00:00.000Z');

  it('uses regular price before the sale starts', () => {
    expect(effectivePrice({ regularPrice, salePrice, saleStarts: starts, saleEnds: ends }, new Date('2026-12-21T09:59:59.999Z'))).toBe(1000);
  });

  it('uses the discounted price at the start and before the end boundary', () => {
    expect(effectivePrice({ regularPrice, salePrice, saleStarts: starts, saleEnds: ends }, starts)).toBe(900);
    expect(effectivePrice({ regularPrice, salePrice, saleStarts: starts, saleEnds: ends }, new Date('2026-12-21T11:59:59.999Z'))).toBe(900);
  });

  it('returns to regular price at the end boundary', () => {
    expect(effectivePrice({ regularPrice, salePrice, saleStarts: starts, saleEnds: ends }, ends)).toBe(1000);
  });

  it('supports an open-ended sale when no end date is configured', () => {
    expect(effectivePrice({ regularPrice, salePrice, saleStarts: starts, saleEnds: null }, new Date('2026-12-21T13:00:00.000Z'))).toBe(900);
  });
});
