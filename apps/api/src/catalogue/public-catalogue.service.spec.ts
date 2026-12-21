import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PublicCatalogueService } from './public-catalogue.service.js';

function makeBranchInventory(over: {
  id: string;
  name?: string;
  lat: number;
  lng: number;
  onHand: number;
  reserved?: number;
  priceOverride: string | null;
}) {
  return {
    onHand: new Prisma.Decimal(over.onHand),
    reserved: new Prisma.Decimal(over.reserved ?? 0),
    priceOverride: over.priceOverride === null ? null : new Prisma.Decimal(over.priceOverride),
    branch: {
      id: over.id,
      name: over.name ?? over.id,
      area: 'Zindabazar',
      district: 'Sylhet',
      addressLine: 'Street 1',
      latitude: new Prisma.Decimal(over.lat),
      longitude: new Prisma.Decimal(over.lng),
    },
  };
}

function makeListing(over: Record<string, unknown> = {}) {
  return {
    id: 'listing-1',
    variantId: 'variant-1',
    title: 'Miniket Rice 5kg',
    condition: 'NEW',
    regularPrice: new Prisma.Decimal('100.00'),
    salePrice: new Prisma.Decimal('90.00'),
    saleStarts: null,
    saleEnds: null,
    isPreorder: false,
    warranty: null,
    returnDays: null,
    returnPolicy: null,
    shop: { id: 'shop-1', name: 'Daily Needs', slug: 'daily-needs' },
    variant: {
      id: 'variant-1',
      variantKey: '5kg',
      attributes: {},
      productId: 'product-1',
      product: { id: 'product-1', nameEn: 'Rice', nameBn: 'চাল', model: null },
    },
    media: [],
    inventories: [],
    ...over,
  };
}

describe('PublicCatalogueService multi-branch pricing (FR-ADD-005)', () => {
  let service: PublicCatalogueService;
  let prisma: {
    product: { findFirst: ReturnType<typeof vi.fn> };
    listing: { findMany: ReturnType<typeof vi.fn> };
  };

  beforeEach(() => {
    prisma = {
      product: { findFirst: vi.fn().mockResolvedValue({ id: 'product-1' }) },
      listing: { findMany: vi.fn().mockResolvedValue([]) },
    };
    service = new PublicCatalogueService(prisma as unknown as PrismaService);
  });

  it('selects the lowest-priced in-stock branch deterministically when no origin is given', async () => {
    const expensiveFirst = makeBranchInventory({
      id: 'branch-a',
      name: 'Expensive Branch',
      lat: 24.9,
      lng: 91.87,
      onHand: 5,
      priceOverride: '120.00',
    });
    const cheapSecond = makeBranchInventory({
      id: 'branch-b',
      name: 'Cheap Branch',
      lat: 24.91,
      lng: 91.88,
      onHand: 5,
      priceOverride: '75.00',
    });
    prisma.listing.findMany
      .mockResolvedValueOnce([makeListing({ inventories: [expensiveFirst, cheapSecond] })])
      .mockResolvedValueOnce([makeListing({ inventories: [cheapSecond, expensiveFirst] })]);

    const first = await service.offers('product-1', {});
    const second = await service.offers('product-1', {});

    expect(first.items[0]).toMatchObject({
      price: 75,
      inStock: true,
      branch: expect.objectContaining({ id: 'branch-b', distanceKm: null }),
    });
    expect(second.items[0]).toMatchObject({
      price: 75,
      inStock: true,
      branch: expect.objectContaining({ id: 'branch-b', distanceKm: null }),
    });
  });

  it('keeps nearest-distance branch when an origin is given, and breaks distance ties by lowest price', async () => {
    const origin = { lat: 24.9, lng: 91.87 };
    const closerHigherPrice = makeBranchInventory({
      id: 'branch-close',
      lat: 24.9,
      lng: 91.87,
      onHand: 5,
      priceOverride: '115.00',
    });
    const fartherLowerPrice = makeBranchInventory({
      id: 'branch-far',
      lat: 24.95,
      lng: 91.92,
      onHand: 5,
      priceOverride: '70.00',
    });
    prisma.listing.findMany.mockResolvedValueOnce([
      makeListing({ inventories: [fartherLowerPrice, closerHigherPrice] }),
    ]);

    const nearestResult = await service.offers('product-1', { lat: origin.lat, lng: origin.lng, sort: 'distance' });
    expect(nearestResult.items[0]).toMatchObject({
      price: 115,
      branch: expect.objectContaining({ id: 'branch-close', distanceKm: 0 }),
    });

    const tieHighFirst = makeBranchInventory({
      id: 'branch-tie-1',
      lat: 24.91,
      lng: 91.87,
      onHand: 5,
      priceOverride: '98.00',
    });
    const tieLowSecond = makeBranchInventory({
      id: 'branch-tie-2',
      lat: 24.91,
      lng: 91.87,
      onHand: 5,
      priceOverride: '82.00',
    });
    prisma.listing.findMany.mockResolvedValueOnce([
      makeListing({ inventories: [tieHighFirst, tieLowSecond] }),
    ]);

    const tieResult = await service.offers('product-1', { lat: origin.lat, lng: origin.lng, sort: 'distance' });
    expect(tieResult.items[0]).toMatchObject({
      price: 82,
      branch: expect.objectContaining({ id: 'branch-tie-2' }),
    });
  });

  it('uses the lowest active branch price when all branches are out of stock, preserving branch: null and inStock: false', async () => {
    prisma.listing.findMany.mockResolvedValueOnce([
      makeListing({
        isPreorder: true,
        inventories: [
          makeBranchInventory({ id: 'branch-1', lat: 24.9, lng: 91.87, onHand: 2, reserved: 2, priceOverride: '95.00' }),
          makeBranchInventory({ id: 'branch-2', lat: 24.91, lng: 91.88, onHand: 0, reserved: 0, priceOverride: '84.00' }),
        ],
      }),
    ]);

    const result = await service.offers('product-1', {});
    expect(result.availability).toBe('NO_NEARBY_STOCK');
    expect(result.items[0]).toMatchObject({
      price: 84,
      inStock: false,
      branch: null,
      rankingScore: null,
      labels: [],
    });
  });

  it('falls back to listing live sale price or regular price when no inventory records exist', async () => {
    prisma.listing.findMany
      .mockResolvedValueOnce([makeListing({ id: 'listing-live', inventories: [] })])
      .mockResolvedValueOnce([
        makeListing({
          id: 'listing-expired',
          inventories: [],
          saleStarts: new Date('2020-01-01T00:00:00.000Z'),
          saleEnds: new Date('2020-01-10T00:00:00.000Z'),
        }),
      ]);

    const liveSale = await service.compare({ listingIds: ['listing-live'] });
    expect(liveSale.items[0]).toMatchObject({
      price: 90,
      regularPrice: 100,
      discountPercent: 10,
      inStock: false,
      branch: null,
    });

    const expiredSale = await service.compare({ listingIds: ['listing-expired'] });
    expect(expiredSale.items[0]).toMatchObject({
      price: 100,
      regularPrice: 100,
      discountPercent: 0,
      inStock: false,
      branch: null,
    });
  });

  it('isolates branch overrides between separate listings/branches and respects expired sale fallback', async () => {
    const expiredListingWithOverride = makeListing({
      id: 'listing-a',
      saleStarts: new Date('2020-01-01T00:00:00.000Z'),
      saleEnds: new Date('2020-01-10T00:00:00.000Z'),
      inventories: [makeBranchInventory({ id: 'branch-a', lat: 24.9, lng: 91.87, onHand: 3, priceOverride: '78.00' })],
    });
    const expiredListingNoOverride = makeListing({
      id: 'listing-b',
      shop: { id: 'shop-2', name: 'Other Shop', slug: 'other-shop' },
      saleStarts: new Date('2020-01-01T00:00:00.000Z'),
      saleEnds: new Date('2020-01-10T00:00:00.000Z'),
      inventories: [makeBranchInventory({ id: 'branch-b', lat: 24.9, lng: 91.87, onHand: 3, priceOverride: null })],
    });
    prisma.listing.findMany.mockResolvedValueOnce([expiredListingWithOverride, expiredListingNoOverride]);

    const result = await service.compare({ listingIds: ['listing-a', 'listing-b'] });
    expect(result.items[0]).toMatchObject({ listingId: 'listing-a', price: 78, discountPercent: 22 });
    expect(result.items[1]).toMatchObject({ listingId: 'listing-b', price: 100, discountPercent: 0 });
  });
});
