import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';
import { effectivePrice } from '../catalogue/public-catalogue.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CatalogMatchDto,
  CreateListingDto,
  ListingQueryDto,
  NewProductDto,
  UpdateListingDto,
} from './dto/listing.dto.js';

type Attributes = Record<string, string | number | boolean>;

const listingSelect = {
  id: true, sku: true, title: true, description: true, condition: true,
  regularPrice: true, salePrice: true, saleStarts: true, saleEnds: true,
  purchaseCost: true, warranty: true, returnDays: true, returnPolicy: true,
  isNegotiable: true, status: true, createdAt: true, updatedAt: true,
  variant: {
    select: {
      id: true, variantKey: true, attributes: true,
      product: { select: { id: true, nameEn: true, nameBn: true, status: true, categoryId: true, attributes: true } },
    },
  },
  inventories: { select: { id: true, branchId: true, onHand: true, reserved: true } },
} satisfies Prisma.ListingSelect;

function cleanAttributes(value: Attributes | undefined, label: string): Attributes {
  const entries = Object.entries(value ?? {});
  if (entries.length > 20) throw new BadRequestException(`${label}: at most 20 attributes.`);
  const result: Attributes = {};
  for (const [key, item] of entries) {
    const ok =
      /^[a-z][a-z0-9_]{0,39}$/.test(key) &&
      (typeof item === 'boolean' || typeof item === 'number' ||
        (typeof item === 'string' && item.length <= 100));
    if (!ok) throw new BadRequestException(`${label}: invalid attribute "${key}".`);
    result[key] = typeof item === 'string' ? item.trim() : item;
  }
  return result;
}

export function variantKeyOf(attributes: Attributes): string {
  const parts = Object.keys(attributes).sort().map((key) => `${key}=${String(attributes[key]).toLowerCase()}`);
  return parts.length ? parts.join('|') : 'default';
}

@Injectable()
export class ListingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The signed-in seller's own shop. Everything here is scoped to it. */
  private async myShop(userId: string) {
    const shop = await this.prisma.shop.findFirst({
      where: { sellerId: userId },
      select: { id: true, status: true, seller: { select: { status: true } }, branches: { select: { id: true } } },
    });
    if (!shop) throw new NotFoundException('No business is registered for this account.');
    return shop;
  }

  /** FR-SEL-006 / ADD-001: suggest matches, never merge automatically. */
  async match(dto: CatalogMatchDto) {
    if (!dto.name && !dto.gtin) throw new BadRequestException('Send a name or a gtin.');

    if (dto.gtin) {
      const variant = await this.prisma.productVariant.findFirst({
        where: {
          gtin: dto.gtin,
          product: { status: 'ACTIVE', category: { isActive: true, isRestricted: false } },
        },
        select: { id: true, variantKey: true, product: { select: { id: true, nameEn: true, nameBn: true, status: true } } },
      });
      if (variant && variant.product.status === 'ACTIVE') {
        return { exact: true, candidates: [{ ...variant.product, variants: [{ id: variant.id, variantKey: variant.variantKey }] }] };
      }
    }
    if (!dto.name) return { exact: false, candidates: [] };

    const name = dto.name.normalize('NFC').toLowerCase().slice(0, 200);
    const rows = await this.prisma.$queryRaw<{ id: string; score: number }[]>`
      SELECT p."id", GREATEST(similarity(lower(p."nameEn"), ${name}::text), similarity(lower(coalesce(p."nameBn", '')), ${name}::text)) AS score
      FROM "Product" p
      JOIN "Category" c ON c."id" = p."categoryId" AND c."isActive" AND NOT c."isRestricted"
      WHERE p."status" = 'ACTIVE'
        ${dto.categoryId ? Prisma.sql`AND p."categoryId" = ${dto.categoryId}::uuid` : Prisma.empty}
        ${dto.brandId ? Prisma.sql`AND p."brandId" = ${dto.brandId}::uuid` : Prisma.empty}
        AND (word_similarity(${name}::text, lower(p."nameEn")) > 0.3 OR lower(p."nameEn") LIKE ${'%' + name.replace(/[\\%_]/g, '\\$&') + '%'} OR similarity(lower(coalesce(p."nameBn", '')), ${name}::text) > 0.3)
      ORDER BY score DESC LIMIT 10`;
    const products = await this.prisma.product.findMany({
      where: { id: { in: rows.map((row) => row.id) } },
      select: {
        id: true, nameEn: true, nameBn: true, model: true,
        brand: { select: { id: true, name: true } },
        variants: { select: { id: true, variantKey: true, attributes: true } },
      },
    });
    return {
      exact: false,
      candidates: rows.map((row) => products.find((product) => product.id === row.id)!).filter(Boolean),
    };
  }

  /** FR-SEL-006. */
  async create(userId: string, dto: CreateListingDto) {
    if ((dto.variantId === undefined) === (dto.newProduct === undefined)) {
      throw new BadRequestException('Send either variantId or newProduct.');
    }
    this.checkPrices(dto.regularPrice, dto.salePrice ?? null, dto.saleStarts ?? null, dto.saleEnds ?? null);

    const shop = await this.myShop(userId);
    const branchIds = new Set(shop.branches.map((branch) => branch.id));
    const stock = dto.stock ?? [];
    if (stock.some((entry) => !branchIds.has(entry.branchId))) {
      throw new BadRequestException('Stock can only be placed in your own branches.');
    }
    if (new Set(stock.map((entry) => entry.branchId)).size !== stock.length) {
      throw new BadRequestException('Each branch can appear once.');
    }

    const wantsPublish = dto.publish !== false;
    const created = await this.run(() =>
      this.prisma.$transaction(async (tx) => {
        const variant = dto.variantId
          ? await this.existingVariant(tx, dto.variantId, userId)
          : await this.newVariant(tx, dto.newProduct!, userId);

        if (wantsPublish) await this.assertRequiredAttributes(tx, variant.product.categoryId, variant);

        const reason = this.blockedReason(shop.status, shop.seller.status, variant.product.status, stock.length);
        const listing = await tx.listing.create({
          data: {
            shopId: shop.id,
            variantId: variant.id,
            sku: dto.sku?.toUpperCase() ?? `SM-${randomBytes(4).toString('hex').toUpperCase()}`,
            title: dto.title ?? variant.product.nameEn,
            description: dto.description,
            condition: dto.condition,
            regularPrice: dto.regularPrice,
            salePrice: dto.salePrice,
            saleStarts: dto.saleStarts,
            saleEnds: dto.saleEnds,
            purchaseCost: dto.purchaseCost,
            warranty: dto.warranty,
            returnDays: dto.returnDays,
            returnPolicy: dto.returnPolicy,
            isNegotiable: dto.isNegotiable ?? false,
            isPreorder: dto.isPreorder ?? false,
            status: wantsPublish && !reason ? 'ACTIVE' : 'DRAFT',
          },
          select: { id: true, status: true, regularPrice: true, salePrice: true, saleStarts: true, saleEnds: true },
        });

        await tx.priceHistory.create({
          data: { listingId: listing.id, price: effectivePrice(listing), changedById: userId },
        });
        for (const entry of stock) {
          const inventory = await tx.inventory.create({
            data: {
              listingId: listing.id, branchId: entry.branchId, onHand: entry.quantity,
              lowStockAlertActive: entry.quantity <= 5,
            },
          });
          await tx.stockMovement.create({
            data: {
              inventoryId: inventory.id, type: 'OPENING', onHandDelta: entry.quantity,
              onHandAfter: entry.quantity, reason: 'Opening stock', opKey: `open:${inventory.id}:${randomUUID()}`,
              actorId: userId,
            },
          });
        }
        return { id: listing.id, status: listing.status, reason: wantsPublish ? reason : 'NOT_REQUESTED' };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }),
    );

    return {
      listing: await this.view(userId, created.id),
      published: created.status === 'ACTIVE',
      notPublishedReason: created.status === 'ACTIVE' ? null : created.reason,
    };
  }

  async list(userId: string, query: ListingQueryDto) {
    const shop = await this.myShop(userId);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const statusFilter: Prisma.ListingWhereInput =
      query.status === 'ARCHIVED'
        ? { status: 'ARCHIVED', deletedAt: { not: null } }
        : { deletedAt: null, ...(query.status ? { status: query.status } : {}) };
    const where: Prisma.ListingWhereInput = {
      shopId: shop.id,
      ...statusFilter,
      ...(query.q ? { OR: [{ title: { contains: query.q, mode: 'insensitive' } }, { sku: { contains: query.q, mode: 'insensitive' } }] } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.listing.findMany({ where, select: listingSelect, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
      this.prisma.listing.count({ where }),
    ]);
    return { items: items.map(present), page, pageSize, total };
  }

  async view(userId: string, id: string) {
    return present(await this.owned(userId, id));
  }

  /** FR-SEL-007. A price change is written to price history. */
  async update(userId: string, id: string, dto: UpdateListingDto) {
    const current = await this.owned(userId, id);
    const next = {
      regularPrice: dto.regularPrice ?? Number(current.regularPrice),
      salePrice: dto.salePrice === undefined ? (current.salePrice === null ? null : Number(current.salePrice)) : dto.salePrice,
      saleStarts: dto.saleStarts === undefined ? current.saleStarts : dto.saleStarts,
      saleEnds: dto.saleEnds === undefined ? current.saleEnds : dto.saleEnds,
    };
    this.checkPrices(next.regularPrice, next.salePrice, next.saleStarts, next.saleEnds);

    const dateChanged = (a: Date | null, b: Date | null) =>
      (a?.getTime() ?? null) !== (b?.getTime() ?? null);
    const priceChanged =
      next.regularPrice !== Number(current.regularPrice) ||
      next.salePrice !== (current.salePrice === null ? null : Number(current.salePrice)) ||
      dateChanged(next.saleStarts, current.saleStarts) ||
      dateChanged(next.saleEnds, current.saleEnds);

    await this.run(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.listing.update({
          where: { id },
          data: {
            title: dto.title, description: dto.description, regularPrice: next.regularPrice,
            salePrice: next.salePrice, saleStarts: next.saleStarts, saleEnds: next.saleEnds,
            purchaseCost: dto.purchaseCost, warranty: dto.warranty, returnDays: dto.returnDays,
            returnPolicy: dto.returnPolicy, isNegotiable: dto.isNegotiable,
          },
        });
        if (priceChanged) {
          await tx.priceHistory.create({
            data: { listingId: id, price: effectivePrice({ ...next, regularPrice: new Prisma.Decimal(next.regularPrice), salePrice: next.salePrice === null ? null : new Prisma.Decimal(next.salePrice) }), changedById: userId },
          });
        }
      }),
    );
    return this.view(userId, id);
  }

  async setActive(userId: string, id: string, active: boolean) {
    const listing = await this.owned(userId, id);
    if (!active) {
      await this.prisma.listing.update({ where: { id }, data: { status: 'INACTIVE' } });
      return this.view(userId, id);
    }
    const shop = await this.myShop(userId);
    const reason = this.blockedReason(shop.status, shop.seller.status, listing.variant.product.status, listing.inventories.length);
    if (reason) throw new ConflictException({ message: 'The listing cannot be activated yet.', reason });
    await this.run(() =>
      this.prisma.$transaction(async (tx) => {
        await this.assertRequiredAttributes(tx, listing.variant.product.categoryId, listing.variant);
        const updated = await tx.listing.updateMany({
          where: { id, shopId: shop.id, deletedAt: null },
          data: { status: 'ACTIVE' },
        });
        if (updated.count !== 1) throw new ConflictException('This listing can no longer be activated.');
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }),
    );
    return this.view(userId, id);
  }

  /** Archives instead of deleting so past orders keep their data. */
  async archive(userId: string, id: string) {
    await this.owned(userId, id);
    const reserved = await this.prisma.inventory.count({ where: { listingId: id, reserved: { gt: 0 } } });
    if (reserved > 0) throw new ConflictException('This listing has open reservations.');
    await this.prisma.listing.update({ where: { id }, data: { status: 'ARCHIVED', deletedAt: new Date() } });
  }

  /** Another seller's listing is a 404, never a 403. */
  private async owned(userId: string, id: string) {
    const listing = await this.prisma.listing.findFirst({
      where: { id, deletedAt: null, shop: { sellerId: userId } },
      select: listingSelect,
    });
    if (!listing) throw new NotFoundException('Listing not found.');
    return listing;
  }

  private blockedReason(shopStatus: string, sellerStatus: string, productStatus: string, stockRows: number) {
    if (sellerStatus !== 'APPROVED') return 'SELLER_NOT_VERIFIED';
    if (shopStatus !== 'ACTIVE') return 'SHOP_NOT_ACTIVE';
    if (productStatus !== 'ACTIVE') return 'PRODUCT_PENDING_APPROVAL';
    if (stockRows === 0) return 'NO_STOCK_ENTERED';
    return null;
  }

  private checkPrices(regular: number, sale: number | null, starts: Date | null, ends: Date | null) {
    if (!(regular > 0)) throw new UnprocessableEntityException('The price must be above 0.');
    if (sale !== null && !(sale > 0 && sale < regular)) {
      throw new UnprocessableEntityException('The discount price must be above 0 and below the regular price.');
    }
    if (starts && ends && ends <= starts) {
      throw new UnprocessableEntityException('The sale must end after it starts.');
    }
  }

  private async existingVariant(tx: Prisma.TransactionClient, variantId: string, userId: string) {
    const variant = await tx.productVariant.findFirst({
      where: {
          id: variantId,
          product: {
            OR: [{ status: 'ACTIVE' }, { status: 'PENDING', createdById: userId }],
            category: { isActive: true, isRestricted: false },
          },
        },
      select: { id: true, attributes: true, product: { select: { id: true, nameEn: true, categoryId: true, status: true, attributes: true } } },
    });
    if (!variant) throw new NotFoundException('Catalogue product not found.');
    return variant;
  }

  /** New proposals wait for administrator approval (ADD-001). */
  private async newVariant(tx: Prisma.TransactionClient, input: NewProductDto, userId: string) {
    const category = await tx.category.findFirst({ where: { id: input.categoryId, isActive: true, isRestricted: false }, select: { id: true } });
    if (!category) throw new BadRequestException('Choose an available category.');
    if (input.brandId && !(await tx.brand.findFirst({ where: { id: input.brandId, isActive: true }, select: { id: true } }))) {
      throw new BadRequestException('Unknown brand.');
    }
    if (input.gtin) {
      const taken = await tx.productVariant.findUnique({ where: { gtin: input.gtin }, select: { id: true } });
      if (taken) throw new ConflictException({ message: 'This barcode is already in the catalogue. Use that product.', variantId: taken.id });
    }
    const attributes = cleanAttributes(input.attributes, 'attributes');
    const variantAttributes = cleanAttributes(input.variantAttributes, 'variantAttributes');
    const product = await tx.product.create({
      data: {
        categoryId: input.categoryId, brandId: input.brandId, nameEn: input.nameEn, nameBn: input.nameBn,
        model: input.model, description: input.description, attributes, createdById: userId, status: 'PENDING',
      },
      select: { id: true, nameEn: true, categoryId: true, status: true, attributes: true },
    });
    const variant = await tx.productVariant.create({
      data: { productId: product.id, gtin: input.gtin, variantKey: variantKeyOf(variantAttributes), attributes: variantAttributes },
      select: { id: true, attributes: true },
    });
    return { ...variant, product };
  }

  /** FR-SEL-009: required category attributes must be filled to publish. */
  private async assertRequiredAttributes(
    tx: Prisma.TransactionClient,
    categoryId: string,
    variant: { attributes: Prisma.JsonValue; product: { attributes: Prisma.JsonValue } },
  ) {
    const category = await tx.category.findFirst({
      where: { id: categoryId, isActive: true, isRestricted: false },
      select: { id: true },
    });
    if (!category) throw new ConflictException('This category is inactive or restricted.');

    const definitions = await tx.attribute.findMany({
      where: { categoryId },
      select: { key: true, dataType: true, isRequired: true, isVariant: true },
    });
    const productAttributes = (variant.product.attributes ?? {}) as Record<string, unknown>;
    const variantAttributes = (variant.attributes ?? {}) as Record<string, unknown>;
    const missing: string[] = [];
    const invalid: string[] = [];

    for (const definition of definitions) {
      const source = definition.isVariant ? variantAttributes : productAttributes;
      const value = source[definition.key];
      if (definition.isRequired && (value === undefined || value === null || value === '')) {
        missing.push(definition.key);
        continue;
      }
      if (value === undefined || value === null || value === '') continue;
      const valid =
        definition.dataType === 'TEXT' ? typeof value === 'string' :
        definition.dataType === 'NUMBER' ? typeof value === 'number' && Number.isFinite(value) :
        typeof value === 'boolean';
      if (!valid) invalid.push(definition.key);
    }

    const definitionByKey = new Map(definitions.map((definition) => [definition.key, definition]));
    for (const key of Object.keys(productAttributes)) {
      const definition = definitionByKey.get(key);
      if (!definition || definition.isVariant) invalid.push(key);
    }
    for (const key of Object.keys(variantAttributes)) {
      const definition = definitionByKey.get(key);
      if (!definition || !definition.isVariant) invalid.push(key);
    }

    if (missing.length) {
      throw new UnprocessableEntityException({ message: 'Required attributes are missing.', fields: [...new Set(missing)] });
    }
    if (invalid.length) {
      throw new UnprocessableEntityException({ message: 'Attribute values do not match category definitions.', fields: [...new Set(invalid)] });
    }
  }

  private async run<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error: unknown) {
      const known = error as { code?: string; meta?: { target?: unknown } };
      if (known?.code === 'P2002') {
        const target = JSON.stringify(known.meta?.target ?? '');
        throw new ConflictException(
          target.includes('sku')
            ? 'This SKU is already used in your shop.'
            : target.includes('variantKey')
              ? 'This product variant already exists in the catalogue.'
              : 'You already list this product in this condition.',
        );
      }
      if (known?.code === 'P2034') {
        throw new ConflictException('The listing changed concurrently. Please retry.');
      }
      throw error;
    }
  }
}

function present(listing: Prisma.ListingGetPayload<{ select: typeof listingSelect }>) {
  const { inventories, ...rest } = listing;
  return {
    ...rest,
    effectivePrice: effectivePrice(listing),
    stock: inventories.map((inventory) => ({
      branchId: inventory.branchId,
      onHand: Number(inventory.onHand),
      reserved: Number(inventory.reserved),
      available: Number(inventory.onHand) - Number(inventory.reserved),
    })),
  };
}
