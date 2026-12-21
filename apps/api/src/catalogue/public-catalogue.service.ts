import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { distanceKm } from './geo.js';
import { highlightOffers } from './highlights.js';
import { CompareDto, OffersQueryDto } from './dto/offers.dto.js';
import { SearchProductsDto } from './dto/search-products.dto.js';
import { NearbyShopsDto } from './dto/nearby-shops.dto.js';
import { branchIsOpen } from './branch-hours.js';
import { escapeLike, expandTokens, normalizeQuery, tokenize } from './search-query.js';
import { effectiveUnitPrice } from '../common/pricing.js';

/** What makes a listing visible to customers (FR-CUS-008). */
const publicListing = {
  status: 'ACTIVE',
  deletedAt: null,
  shop: { status: 'ACTIVE', seller: { status: 'APPROVED' } },
  variant: { product: { status: 'ACTIVE', category: { isActive: true, isRestricted: false } } },
} satisfies Prisma.ListingWhereInput;

const offerInclude = {
  shop: { select: { id: true, name: true, slug: true } },
  variant: {
    select: {
      id: true,
      variantKey: true,
      attributes: true,
      productId: true,
      product: { select: { id: true, nameEn: true, nameBn: true, model: true } },
    },
  },
  media: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, type: true, altText: true, videoUrl: true, sortOrder: true, isCover: true },
  },
  inventories: {
    where: { branch: { status: 'ACTIVE' } },
    select: {
      onHand: true,
      reserved: true,
      priceOverride: true,
      branch: {
        select: {
          id: true, name: true, area: true, district: true, addressLine: true,
          latitude: true, longitude: true,
        },
      },
    },
  },
} satisfies Prisma.ListingInclude;

type OfferRow = Prisma.ListingGetPayload<{ include: typeof offerInclude }>;

/** The price a customer pays now: branch override, then live sale price, then regular price. */
export function effectivePrice(
  listing: { regularPrice: Prisma.Decimal; salePrice: Prisma.Decimal | null; saleStarts: Date | null; saleEnds: Date | null },
  now = new Date(),
  priceOverride?: Prisma.Decimal | null,
): number {
  return Number(effectiveUnitPrice(listing, priceOverride, now));
}

@Injectable()
export class PublicCatalogueService {
  constructor(private readonly prisma: PrismaService) {}


  /** FR-CUS-016: active nearby branches, exact Haversine radius and stock-aware shop summary. */
  async nearbyShops(dto: NearbyShopsDto) {
    const radiusKm = dto.radiusKm ?? 5;
    const latDelta = radiusKm / 110.574;
    const cosLat = Math.max(0.01, Math.cos((dto.lat * Math.PI) / 180));
    const lngDelta = Math.min(180, radiusKm / (111.320 * cosLat));
    const now = new Date();
    const branches = await this.prisma.shopBranch.findMany({
      where: {
        status: 'ACTIVE',
        latitude: { gte: dto.lat - latDelta, lte: dto.lat + latDelta },
        longitude: { gte: dto.lng - lngDelta, lte: dto.lng + lngDelta },
        shop: { status: 'ACTIVE', seller: { status: 'APPROVED' } },
      },
      include: {
        openingHours: { orderBy: { dayOfWeek: 'asc' } },
        closures: { where: { startsAt: { lte: now }, endsAt: { gt: now } } },
        shop: {
          select: {
            id: true, name: true, slug: true,
            seller: { select: { businessName: true, businessPhone: true, businessEmail: true } },
            listings: {
              where: { ...publicListing, inventories: { some: { onHand: { gt: 0 } } } },
              select: { id: true },
              take: 1,
            },
          },
        },
      },
      take: 2000,
    });
    const items = branches.map((branch) => ({
      branchId: branch.id,
      shopId: branch.shop.id,
      shopName: branch.shop.name,
      slug: branch.shop.slug,
      businessName: branch.shop.seller.businessName,
      phone: branch.phone ?? branch.shop.seller.businessPhone,
      addressLine: branch.addressLine,
      area: branch.area,
      district: branch.district,
      latitude: Number(branch.latitude),
      longitude: Number(branch.longitude),
      distanceKm: distanceKm(dto, { lat: Number(branch.latitude), lng: Number(branch.longitude) }),
      isOpen: branchIsOpen(branch.openingHours, branch.closures, now),
      deliveryAvailable: branch.deliveryAvailable,
      hasPublicListings: branch.shop.listings.length > 0,
    })).filter((branch) => branch.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .map((branch) => ({ ...branch, distanceKm: Math.round(branch.distanceKm * 10) / 10 }));
    return { items, radiusKm, count: items.length, suggestedRadiusKm: items.length ? null : Math.min(100, radiusKm * 2) };
  }

  /** FR-CUS-017: public shop profile, branch hours/status, directions coordinates and active products. */
  async shopDetails(slug: string) {
    const now = new Date();
    const shop = await this.prisma.shop.findFirst({
      where: { slug, status: 'ACTIVE', seller: { status: 'APPROVED' } },
      select: {
        id: true, name: true, slug: true, createdAt: true,
        seller: { select: { businessName: true, businessPhone: true, businessEmail: true } },
        branches: {
          where: { status: 'ACTIVE' },
          include: {
            openingHours: { orderBy: { dayOfWeek: 'asc' } },
            closures: { where: { endsAt: { gt: now } }, orderBy: { startsAt: 'asc' } },
          },
        },
        listings: {
          where: publicListing,
          select: {
            id: true, title: true, condition: true, regularPrice: true, salePrice: true,
            saleStarts: true, saleEnds: true, isPreorder: true,
            media: {
              orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
              select: { id: true, type: true, altText: true, videoUrl: true, sortOrder: true, isCover: true },
            },
            variant: { select: { product: { select: { id: true, nameEn: true, nameBn: true, model: true } } } },
            inventories: {
              where: { branch: { status: 'ACTIVE' } },
              select: { onHand: true, reserved: true, branchId: true, priceOverride: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
      },
    });
    if (!shop) throw new NotFoundException('Shop not found.');
    return {
      id: shop.id,
      name: shop.name,
      slug: shop.slug,
      business: shop.seller,
      branches: shop.branches.map((branch) => ({
        id: branch.id, name: branch.name, addressLine: branch.addressLine,
        area: branch.area, district: branch.district, phone: branch.phone,
        latitude: Number(branch.latitude), longitude: Number(branch.longitude),
        deliveryAvailable: branch.deliveryAvailable,
        openingHours: branch.openingHours,
        closures: branch.closures,
        isOpen: branchIsOpen(branch.openingHours, branch.closures, now),
      })),
      products: shop.listings.map((listing) => {
        const availableInventories = listing.inventories.filter(
          (inventory) => Number(inventory.onHand) > Number(inventory.reserved),
        );
        const pricedInventories = availableInventories.length
          ? availableInventories
          : listing.inventories;
        const price = pricedInventories.length
          ? Math.min(...pricedInventories.map((inventory) => effectivePrice(listing, now, inventory.priceOverride)))
          : effectivePrice(listing, now);
        return {
          listingId: listing.id,
          product: listing.variant.product,
          title: listing.title,
          condition: listing.condition,
          price,
          inStock: availableInventories.length > 0,
          isPreorder: listing.isPreorder,
          media: listing.media.map((item) => ({
            ...item,
            url: item.type === 'IMAGE' ? `/api/v1/files/listing-media/${item.id}` : null,
          })),
        };
      }),
    };
  }

  brands(q?: string) {
    return this.prisma.brand.findMany({
      where: { isActive: true, ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}) },
      select: { id: true, name: true, nameBn: true },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  /** FR-CUS-008, 009, 010. Only public listings are ever searched. */
  async search(dto: SearchProductsDto) {
    const hasLocation = dto.lat !== undefined && dto.lng !== undefined;
    if ((dto.lat === undefined) !== (dto.lng === undefined)) {
      throw new BadRequestException('Send both lat and lng.');
    }
    if ((dto.radiusKm !== undefined || dto.sort === 'distance') && !hasLocation) {
      throw new BadRequestException('Distance needs a location (lat and lng).');
    }
    if (dto.minPrice !== undefined && dto.maxPrice !== undefined && dto.minPrice > dto.maxPrice) {
      throw new BadRequestException('minPrice is above maxPrice.');
    }

    const page = dto.page ?? 1;
    const pageSize = dto.pageSize ?? 20;
    const q = normalizeQuery(dto.q ?? '');
    const tokens = tokenize(q);

    const fragments: Prisma.Sql[] = [];
    let synonymRows: { term: string; canonical: string }[] = [];
    if (tokens.length > 0) {
      const direct = await this.prisma.synonym.findMany({ where: { term: { in: tokens } } });
      const canonicals = [...new Set(direct.map((row) => row.canonical))];
      synonymRows = canonicals.length
        ? await this.prisma.synonym.findMany({ where: { canonical: { in: canonicals } } })
        : [];
    }

    const text = Prisma.sql`lower(concat_ws(' ', p."nameEn", p."nameBn", p."model", br."name", br."nameBn", c."nameEn", c."nameBn", p."description", array_to_string(p."keywords", ' ')))`;
    for (const group of expandTokens(tokens, synonymRows)) {
      const patterns = group.map((word) => `%${escapeLike(word)}%`);
      // Short words must match exactly; longer ones may be misspelt.
      const fuzzy = group[0].length >= 4
        ? Prisma.sql` OR word_similarity(${group[0]}::text, lower(p."nameEn")) > 0.45 OR word_similarity(${group[0]}::text, lower(coalesce(br."name", ''))) > 0.55`
        : Prisma.empty;
      fragments.push(Prisma.sql`(${text} ILIKE ANY(${patterns}::text[])${fuzzy})`);
    }

    if (dto.categoryId) {
      const rows = await this.prisma.$queryRaw<{ id: string }[]>`
        WITH RECURSIVE tree AS (
          SELECT "id" FROM "Category" WHERE "id" = ${dto.categoryId}::uuid AND "isActive" AND NOT "isRestricted"
          UNION ALL
          SELECT c."id" FROM "Category" c JOIN tree t ON c."parentId" = t."id" WHERE c."isActive" AND NOT c."isRestricted"
        ) SELECT "id" FROM tree`;
      if (rows.length === 0) return { items: [], page, pageSize, total: 0 };
      fragments.push(Prisma.sql`p."categoryId" IN (${Prisma.join(rows.map((row) => row.id))})`);
    }
    if (dto.brandId) fragments.push(Prisma.sql`p."brandId" = ${dto.brandId}::uuid`);

    const lat = dto.lat ?? 0;
    const lng = dto.lng ?? 0;
    const branchDistance = hasLocation
      ? Prisma.sql`6371 * 2 * asin(sqrt(least(1, power(sin(radians(b."latitude"::float8 - ${lat}::float8) / 2), 2) + cos(radians(${lat}::float8)) * cos(radians(b."latitude"::float8)) * power(sin(radians(b."longitude"::float8 - ${lng}::float8) / 2), 2))))`
      : Prisma.sql`NULL::float8`;

    const offerFilters: Prisma.Sql[] = [];
    if (dto.minPrice !== undefined) offerFilters.push(Prisma.sql`o.price >= ${dto.minPrice}::float8`);
    if (dto.maxPrice !== undefined) offerFilters.push(Prisma.sql`o.price <= ${dto.maxPrice}::float8`);
    if (dto.condition) offerFilters.push(Prisma.sql`o.condition = ${dto.condition}::"ItemCondition"`);
    if (dto.radiusKm !== undefined) offerFilters.push(Prisma.sql`o.dist <= ${dto.radiusKm}::float8`);
    const availabilityFilter =
      dto.inStock === undefined
        ? Prisma.empty
        : dto.inStock
          ? Prisma.sql`HAVING bool_or(o.avail > 0)`
          : Prisma.sql`HAVING NOT bool_or(o.avail > 0)`;

    const relevance = q
      ? Prisma.sql`GREATEST(similarity(lower(p."nameEn"), ${q}::text), similarity(lower(coalesce(p."nameBn", '')), ${q}::text), CASE WHEN ${text} LIKE ${'%' + escapeLike(q) + '%'} THEN 0.6 ELSE 0 END)`
      : Prisma.sql`0::float8`;
    const order =
      dto.sort === 'price'
        ? Prisma.sql`min_price ASC, relevance DESC, p."nameEn" ASC, p."id" ASC`
        : dto.sort === 'distance'
          ? Prisma.sql`nearest_km ASC NULLS LAST, relevance DESC, p."nameEn" ASC, p."id" ASC`
          : Prisma.sql`relevance DESC, p."nameEn" ASC, p."id" ASC`;

    const rows = await this.prisma.$queryRaw<
      Array<{
        id: string; nameEn: string; nameBn: string | null; model: string | null;
        brand: string | null; categoryId: string; categoryEn: string; categoryBn: string;
        shop_count: number; min_price: number; nearest_km: number | null; in_stock: boolean;
        relevance: number; total: bigint;
      }>
    >`
      WITH o AS (
        SELECT l."id", v."productId", l."shopId", l."condition",
          COALESCE(br_inv."priceOverride",
            CASE WHEN l."salePrice" IS NOT NULL
                   AND (l."saleStarts" IS NULL OR l."saleStarts" <= now())
                   AND (l."saleEnds" IS NULL OR l."saleEnds" > now())
                 THEN l."salePrice" ELSE l."regularPrice" END
          )::float8 AS price,
          COALESCE(br_inv.avail, 0)::float8 AS avail,
          CASE WHEN br_inv.avail > 0 THEN br_inv.dist ELSE NULL::float8 END AS dist
        FROM "Listing" l
        JOIN "ProductVariant" v ON v."id" = l."variantId"
        JOIN "Shop" s ON s."id" = l."shopId"
        JOIN "SellerProfile" sp ON sp."userId" = s."sellerId"
        LEFT JOIN LATERAL (
          SELECT i."priceOverride",
            (i."onHand" - i."reserved") AS avail,
            ${branchDistance} AS dist
          FROM "Inventory" i
          JOIN "ShopBranch" b ON b."id" = i."branchId"
          WHERE i."listingId" = l."id"
            AND b."shopId" = l."shopId"
            AND b."status" = 'ACTIVE'
        ) br_inv ON true
        WHERE l."status" = 'ACTIVE' AND l."deletedAt" IS NULL
          AND s."status" = 'ACTIVE' AND sp."status" = 'APPROVED'
      )
      SELECT p."id", p."nameEn", p."nameBn", p."model", br."name" AS brand,
        c."id" AS "categoryId", c."nameEn" AS "categoryEn", c."nameBn" AS "categoryBn",
        count(DISTINCT o."shopId")::int AS shop_count,
        COALESCE(min(o.price) FILTER (WHERE o.avail > 0), min(o.price))::float8 AS min_price,
        min(o.dist)::float8 AS nearest_km,
        bool_or(o.avail > 0) AS in_stock,
        ${relevance}::float8 AS relevance,
        count(*) OVER() AS total
      FROM "Product" p
      JOIN "Category" c ON c."id" = p."categoryId" AND c."isActive" AND NOT c."isRestricted"
      LEFT JOIN "Brand" br ON br."id" = p."brandId"
      JOIN o ON o."productId" = p."id"
      WHERE ${Prisma.join([Prisma.sql`p."status" = 'ACTIVE'`, ...offerFilters, ...fragments], ' AND ')}
      GROUP BY p."id", br."name", br."nameBn", c."id"
      ${availabilityFilter}
      ORDER BY ${order}
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`;

    return {
      items: rows.map((row) => ({
        productId: row.id,
        nameEn: row.nameEn,
        nameBn: row.nameBn,
        model: row.model,
        brand: row.brand,
        category: { id: row.categoryId, nameEn: row.categoryEn, nameBn: row.categoryBn },
        shopCount: row.shop_count,
        lowestPrice: row.min_price,
        nearestDistanceKm: row.nearest_km === null ? null : Math.round(row.nearest_km * 10) / 10,
        inStock: row.in_stock,
      })),
      page,
      pageSize,
      total: rows.length ? Number(rows[0].total) : 0,
    };
  }

  async product(id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, status: 'ACTIVE', category: { isActive: true, isRestricted: false } },
      select: {
        id: true, nameEn: true, nameBn: true, model: true, description: true, attributes: true,
        category: { select: { id: true, nameEn: true, nameBn: true } },
        brand: { select: { id: true, name: true, nameBn: true } },
        variants: { select: { id: true, variantKey: true, attributes: true, unit: true } },
      },
    });
    if (!product) throw new NotFoundException('Product not found.');
    return product;
  }

  /** FR-CUS-012, 014: every shop selling the product, with highlights. */
  async offers(productId: string, query: OffersQueryDto) {
    const origin = this.origin(query.lat, query.lng);
    if ((query.sort === 'distance' || query.sort === 'balanced' || query.maxDistanceKm !== undefined) && !origin) {
      throw new BadRequestException('Location is required to sort offers by distance.');
    }
    await this.product(productId);
    const listings = await this.prisma.listing.findMany({
      where: { ...publicListing, variant: { productId, product: { status: 'ACTIVE' }, ...(query.variantId ? { id: query.variantId } : {}) } },
      include: offerInclude,
    });
    const presented = this.present(listings, origin, query.sort ?? 'price', query.distanceWeightTakaPerKm ?? 10).items;
    const priceMatched = presented.filter(
      (offer) => query.maxPrice === undefined || offer.price <= query.maxPrice,
    );
    const inStock = priceMatched.filter((offer) =>
      offer.inStock &&
      (query.maxDistanceKm === undefined ||
        (offer.branch?.distanceKm !== null &&
          offer.branch?.distanceKm !== undefined &&
          offer.branch.distanceKm <= query.maxDistanceKm)),
    );
    if (inStock.length > 0) {
      // Keep matching out-of-stock listings visible when no distance cutoff is
      // requested so customers can compare availability; in-stock offers remain
      // ranked first by present(). A distance cutoff needs a real branch, so
      // only in-stock offers within that radius can be returned in that case.
      const items = query.maxDistanceKm === undefined
        ? priceMatched
        : inStock;
      return {
        items,
        availability: 'IN_STOCK' as const,
        preorderAvailable: items.some((offer) => !offer.inStock && offer.isPreorder),
      };
    }

    const preorder = priceMatched.filter((offer) => offer.isPreorder);
    return {
      items: preorder,
      availability: 'NO_NEARBY_STOCK' as const,
      preorderAvailable: preorder.length > 0,
      message: preorder.length ? 'No matching in-stock offer is available nearby; preorder options are shown.' : 'No matching in-stock offer is available nearby.',
    };
  }

  /** FR-CUS-013. Different products are allowed but flagged. */
  async compare(dto: CompareDto) {
    if (new Set(dto.listingIds).size !== dto.listingIds.length) {
      throw new BadRequestException('Each listing can be compared once.');
    }
    const origin = this.origin(dto.lat, dto.lng);
    const listings = await this.prisma.listing.findMany({
      where: { ...publicListing, id: { in: dto.listingIds } },
      include: offerInclude,
    });
    if (listings.length !== dto.listingIds.length) {
      throw new NotFoundException('One or more listings are not available.');
    }
    const ordered = dto.listingIds.map((id) => listings.find((listing) => listing.id === id)!);
    const result = this.present(ordered, origin, null);
    return {
      ...result,
      differentProducts: new Set(listings.map((listing) => listing.variant.productId)).size > 1,
    };
  }

  private origin(lat?: number, lng?: number) {
    if ((lat === undefined) !== (lng === undefined)) {
      throw new BadRequestException('Send both lat and lng.');
    }
    return lat === undefined || lng === undefined ? null : { lat, lng };
  }

  private present(listings: OfferRow[], origin: { lat: number; lng: number } | null, sort: 'price' | 'distance' | 'balanced' | null, distanceWeightTakaPerKm = 10) {
    const now = new Date();
    const offers = listings.map((listing) => {
      const branches = listing.inventories.map((inventory) => ({
        ...inventory.branch,
        effectivePrice: effectivePrice(listing, now, inventory.priceOverride),
        distanceKm: origin
          ? distanceKm(origin, { lat: Number(inventory.branch.latitude), lng: Number(inventory.branch.longitude) })
          : null,
        available: Number(inventory.onHand) - Number(inventory.reserved),
      }));
      // A nearby branch is useful only when the item is actually available there.
      const availableBranches = branches.filter((branch) => branch.available > 0);
      const nearest = [...availableBranches]
        .sort((a, b) => {
          if (a.distanceKm === null && b.distanceKm === null) {
            return a.effectivePrice - b.effectivePrice || a.id.localeCompare(b.id);
          }
          if (a.distanceKm === null) return 1;
          if (b.distanceKm === null) return -1;
          return a.distanceKm - b.distanceKm || a.effectivePrice - b.effectivePrice || a.id.localeCompare(b.id);
        })[0] ?? null;
      const fallbackPrice = branches.length
        ? Math.min(...branches.map((branch) => branch.effectivePrice))
        : effectivePrice(listing, now);
      const price = nearest ? nearest.effectivePrice : fallbackPrice;
      const regular = Number(listing.regularPrice);
      return {
        listingId: listing.id,
        productId: listing.variant.productId,
        variantId: listing.variantId,
        title: listing.title,
        productName: listing.variant.product,
        variant: { key: listing.variant.variantKey, attributes: listing.variant.attributes },
        shop: listing.shop,
        branch: nearest ? {
          id: nearest.id, name: nearest.name, area: nearest.area, district: nearest.district,
          addressLine: nearest.addressLine,
          distanceKm: nearest.distanceKm === null ? null : Math.round(nearest.distanceKm * 10) / 10,
        } : null,
        condition: listing.condition,
        price,
        regularPrice: regular,
        discountPercent: price < regular ? Math.round((1 - price / regular) * 100) : 0,
        inStock: branches.some((branch) => branch.available > 0),
        isPreorder: listing.isPreorder,
        warranty: listing.warranty,
        returnDays: listing.returnDays,
        returnPolicy: listing.returnPolicy,
        deliveryCharge: null as number | null,
        media: listing.media.map((item) => ({
          ...item,
          url: item.type === 'IMAGE' ? `/api/v1/files/listing-media/${item.id}` : null,
        })),
        _distance: nearest?.distanceKm ?? null,
        _rankingScore: nearest?.distanceKm == null ? null : price + nearest.distanceKm * distanceWeightTakaPerKm,
      };
    });

    const { labels, totals } = highlightOffers(
      offers.map((offer) => ({
        id: offer.listingId, price: offer.price, deliveryCharge: offer.deliveryCharge,
        inStock: offer.inStock, distanceKm: offer._distance,
      })),
    );

    const rows = offers.map(({ _distance, _rankingScore, ...offer }) => ({
      ...offer,
      total: totals.get(offer.listingId)!,
      labels: labels.get(offer.listingId)!,
      rankingScore: _rankingScore === null ? null : Math.round(_rankingScore * 100) / 100,
    }));
    if (sort === 'price') rows.sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.price - b.price);
    if (sort === 'distance') rows.sort((a, b) => Number(b.inStock) - Number(a.inStock) || (a.branch?.distanceKm ?? Infinity) - (b.branch?.distanceKm ?? Infinity));
    if (sort === 'balanced') rows.sort((a, b) => Number(b.inStock) - Number(a.inStock) || (a.rankingScore ?? Infinity) - (b.rankingScore ?? Infinity));
    return { items: rows };
  }
}
