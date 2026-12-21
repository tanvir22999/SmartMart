import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DeliveryMethod, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto.js';

const cartInclude = {
  items: {
    orderBy: { createdAt: 'asc' },
    include: {
      inventory: {
        include: {
          branch: {
            select: {
              id: true,
              shopId: true,
              name: true,
              area: true,
              district: true,
              status: true,
              deliveryAvailable: true,
            },
          },
          listing: {
            select: {
              id: true,
              shopId: true,
              status: true,
              deletedAt: true,
              title: true,
              regularPrice: true,
              salePrice: true,
              saleStarts: true,
              saleEnds: true,
              media: { orderBy: { sortOrder: 'asc' }, take: 1, select: { id: true, altText: true } },
              shop: { select: { id: true, name: true, status: true, seller: { select: { status: true } } } },
              variant: { select: { product: { select: { nameEn: true, nameBn: true, status: true, category: { select: { isActive: true, isRestricted: true } } } } } },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

type CartItemRow = Prisma.CartGetPayload<{ include: typeof cartInclude }>['items'][number];

type ListingPriceFields = {
  regularPrice: Prisma.Decimal;
  salePrice: Prisma.Decimal | null;
  saleStarts: Date | null;
  saleEnds: Date | null;
};

type InventoryVisibilityRow = {
  onHand: Prisma.Decimal;
  reserved: Prisma.Decimal;
  listing: ListingPriceFields & {
    status: string;
    deletedAt: Date | null;
    shop: { status: string; seller: { status: string } };
    variant: { product: { status: string; category: { isActive: boolean; isRestricted: boolean } } };
  };
  branch: { id: string; shopId: string; name: string; area: string; district: string; status: string; deliveryAvailable: boolean };
};

type DeliveryQuote = {
  addressId: string | null;
  selectedMethod: DeliveryMethod | null;
  availableMethods: DeliveryMethod[];
  zoneMatched: boolean;
  freeDeliveryThreshold: number | null;
  estimatedMinMinutes: number | null;
  estimatedMaxMinutes: number | null;
  deliveryCharge: number | null;
  total: number | null;
};

function currentPrice(listing: ListingPriceFields): Prisma.Decimal {
  const now = new Date();
  const saleIsLive = listing.salePrice !== null &&
    (listing.saleStarts === null || listing.saleStarts <= now) &&
    (listing.saleEnds === null || listing.saleEnds >= now);
  return saleIsLive ? listing.salePrice! : listing.regularPrice;
}

function isVisible(row: InventoryVisibilityRow): boolean {
  return row.listing.status === 'ACTIVE' &&
    row.listing.deletedAt === null &&
    row.listing.shop.status === 'ACTIVE' &&
    row.listing.shop.seller.status === 'APPROVED' &&
    row.listing.variant.product.status === 'ACTIVE' &&
    row.listing.variant.product.category.isActive &&
    !row.listing.variant.product.category.isRestricted &&
    row.branch.status === 'ACTIVE';
}

function availableQuantity(row: Pick<InventoryVisibilityRow, 'onHand' | 'reserved'>): Prisma.Decimal {
  const available = row.onHand.minus(row.reserved);
  return available.lt(0) ? new Prisma.Decimal(0) : available;
}

function roundMoney(value: Prisma.Decimal): number {
  return Number(value.toDecimalPlaces(2).toFixed(2));
}

function normalizeAreaKey(district: string, area: string): string {
  return `${district.trim().toLowerCase()}::${area.trim().toLowerCase()}`;
}

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async getCart(customerId: string, options?: { addressId?: string }) {
    const cart = await this.prisma.cart.findUnique({
      where: { customerId },
      include: cartInclude,
    });
    if (!cart) return { groups: [], itemCount: 0, subtotal: 0, deliveryCharge: null, total: null };

    const groups = new Map<string, {
      shopId: string;
      shopName: string;
      branchId: string;
      branchName: string;
      branchDistrict: string;
      branchArea: string;
      branchStatus: string;
      branchDeliveryAvailable: boolean;
      inventoryIds: Set<string>;
      items: Array<Record<string, unknown>>;
      subtotalDecimal: Prisma.Decimal;
      deliveryAvailable: boolean;
    }>();
    let itemCount = 0;

    for (const item of cart.items as CartItemRow[]) {
      const { inventory, inventoryId } = item;
      const { listing, branch } = inventory;
      const visible = isVisible(inventory);
      const liveAvailable = visible ? availableQuantity(inventory) : new Prisma.Decimal(0);
      const price = visible ? currentPrice(listing) : null;
      const priceChanged = price !== null && !price.equals(item.acceptedUnitPrice);
      const stockChanged = !liveAvailable.equals(item.acceptedAvailable);
      const unavailable = !visible || liveAvailable.lte(0);
      const quantityExceedsStock = !unavailable && item.quantity.gt(liveAvailable);
      const requiresAcknowledgement = priceChanged || stockChanged;
      const eligibleForCheckout = !unavailable && !quantityExceedsStock && !requiresAcknowledgement;
      const lineSubtotalDecimal = price === null || unavailable
        ? null
        : price.mul(item.quantity).toDecimalPlaces(2);
      const lineSubtotal = lineSubtotalDecimal === null ? null : roundMoney(lineSubtotalDecimal);
      const image = listing.media[0] ?? null;
      const view = {
        id: item.id,
        listingId: listing.id,
        inventoryId,
        title: listing.title,
        productNameEn: listing.variant.product.nameEn,
        productNameBn: listing.variant.product.nameBn,
        quantity: Number(item.quantity),
        acceptedUnitPrice: roundMoney(item.acceptedUnitPrice),
        unitPrice: price === null ? null : roundMoney(price),
        currentUnitPrice: price === null ? null : roundMoney(price),
        acceptedAvailable: Number(item.acceptedAvailable),
        liveAvailable: Number(liveAvailable),
        lineSubtotal,
        priceChanged,
        stockChanged,
        unavailable,
        quantityExceedsStock,
        requiresAcknowledgement,
        eligibleForCheckout,
        branch: {
          id: branch.id,
          name: branch.name,
          area: branch.area,
          district: branch.district,
          deliveryAvailable: branch.deliveryAvailable,
        },
        image: image ? { id: image.id, altText: image.altText, url: `/api/v1/files/listing-media/${image.id}` } : null,
      };
      const groupKey = `${listing.shopId}:${branch.id}`;
      let group = groups.get(groupKey);
      if (!group) {
        group = {
          shopId: listing.shopId,
          shopName: listing.shop.name,
          branchId: branch.id,
          branchName: branch.name,
          branchDistrict: branch.district,
          branchArea: branch.area,
          branchStatus: branch.status,
          branchDeliveryAvailable: branch.deliveryAvailable,
          inventoryIds: new Set<string>(),
          items: [],
          subtotalDecimal: new Prisma.Decimal(0),
          deliveryAvailable: branch.deliveryAvailable,
        };
        groups.set(groupKey, group);
      }
      group.inventoryIds.add(inventoryId);
      group.items.push(view);
      group.deliveryAvailable = group.deliveryAvailable && branch.deliveryAvailable;
      if (lineSubtotalDecimal !== null) group.subtotalDecimal = group.subtotalDecimal.plus(lineSubtotalDecimal);
      itemCount += 1;
    }

    const prismaAny = this.prisma as unknown as Record<string, any>;
    const address = options?.addressId && prismaAny.customerAddress?.findFirst
      ? await prismaAny.customerAddress.findFirst({
          where: { id: options.addressId, userId: customerId, deletedAt: null },
        })
      : prismaAny.customerAddress?.findFirst
        ? await prismaAny.customerAddress.findFirst({
            where: { userId: customerId, deletedAt: null },
            orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
          })
        : null;

    const branchIds = [...new Set([...groups.values()].map((g) => g.branchId))];
    const allInventoryIds = [...new Set([...groups.values()].flatMap((g) => [...g.inventoryIds]))];

    const [settingsRows, zoneRows, exceptionRows] = await Promise.all([
      branchIds.length && prismaAny.branchDeliverySettings?.findMany
        ? prismaAny.branchDeliverySettings.findMany({ where: { branchId: { in: branchIds } } })
        : Promise.resolve([]),
      branchIds.length && prismaAny.deliveryZone?.findMany
        ? prismaAny.deliveryZone.findMany({ where: { branchId: { in: branchIds }, isActive: true } })
        : Promise.resolve([]),
      allInventoryIds.length && prismaAny.inventoryDeliveryException?.findMany
        ? prismaAny.inventoryDeliveryException.findMany({ where: { inventoryId: { in: allInventoryIds } } })
        : Promise.resolve([]),
    ]);

    const settingsByBranch = new Map<string, any>((settingsRows as any[]).map((r) => [r.branchId, r]));
    const zonesByBranch = new Map<string, any[]>();
    for (const z of zoneRows as any[]) {
      const list = zonesByBranch.get(z.branchId) ?? [];
      list.push(z);
      zonesByBranch.set(z.branchId, list);
    }
    const blockedByInventory = new Map<string, Set<DeliveryMethod>>();
    for (const ex of exceptionRows as any[]) {
      const set = blockedByInventory.get(ex.inventoryId) ?? new Set<DeliveryMethod>();
      for (const m of ex.blockedMethods ?? []) set.add(m as DeliveryMethod);
      blockedByInventory.set(ex.inventoryId, set);
    }

    let cartDeliveryDecimal = new Prisma.Decimal(0);
    let allGroupsPriced = groups.size > 0;
    const addressKey = address ? normalizeAreaKey(address.district, address.area) : null;

    const presented = [...groups.values()].map((group) => {
      const blocked = new Set<DeliveryMethod>();
      for (const invId of group.inventoryIds) {
        const invBlocked = blockedByInventory.get(invId);
        if (invBlocked) {
          for (const m of invBlocked) blocked.add(m);
        }
      }

      const settings = settingsByBranch.get(group.branchId) ?? null;
      const enabledMethods = new Set<DeliveryMethod>(settings?.methods ?? []);
      const matchingZones = addressKey
        ? (zonesByBranch.get(group.branchId) ?? []).filter(
            (z) => normalizeAreaKey(z.district, z.area) === addressKey,
          )
        : [];
      const zoneMatched = matchingZones.length > 0;

      const candidateMethods: DeliveryMethod[] = [];
      if (group.branchStatus === 'ACTIVE') {
        if (group.branchDeliveryAvailable && zoneMatched) {
          for (const z of matchingZones) {
            const method = z.method as DeliveryMethod;
            if (enabledMethods.has(method) && !blocked.has(method) && !candidateMethods.includes(method)) {
              candidateMethods.push(method);
            }
          }
        }
        if (!blocked.has(DeliveryMethod.PICKUP)) {
          const pickupEnabled = settings ? enabledMethods.has(DeliveryMethod.PICKUP) : true;
          if (pickupEnabled && !candidateMethods.includes(DeliveryMethod.PICKUP)) {
            candidateMethods.push(DeliveryMethod.PICKUP);
          }
        }
      }

      const selectedMethod = candidateMethods[0] ?? null;
      const matchedZone = selectedMethod && selectedMethod !== DeliveryMethod.PICKUP
        ? matchingZones.find((z) => z.method === selectedMethod) ?? null
        : null;

      let deliveryChargeDecimal: Prisma.Decimal | null = null;
      let thresholdDecimal: Prisma.Decimal | null = null;
      let etaMin: number | null = settings?.estimatedMinMinutes ?? null;
      let etaMax: number | null = settings?.estimatedMaxMinutes ?? null;

      if (selectedMethod === DeliveryMethod.PICKUP) {
        deliveryChargeDecimal = new Prisma.Decimal(0);
      } else if (matchedZone) {
        thresholdDecimal = matchedZone.freeDeliveryThreshold ?? settings?.defaultFreeDeliveryThreshold ?? null;
        const zoneFee = new Prisma.Decimal(matchedZone.deliveryFee);
        deliveryChargeDecimal = thresholdDecimal !== null && group.subtotalDecimal.gte(new Prisma.Decimal(thresholdDecimal))
          ? new Prisma.Decimal(0)
          : zoneFee;
        etaMin = matchedZone.estimatedMinMinutes ?? etaMin;
        etaMax = matchedZone.estimatedMaxMinutes ?? etaMax;
      }

      if (deliveryChargeDecimal === null) {
        allGroupsPriced = false;
      } else {
        cartDeliveryDecimal = cartDeliveryDecimal.plus(deliveryChargeDecimal);
      }

      const deliveryQuote: DeliveryQuote = {
        addressId: address?.id ?? null,
        selectedMethod,
        availableMethods: candidateMethods,
        zoneMatched,
        freeDeliveryThreshold: thresholdDecimal === null ? null : roundMoney(new Prisma.Decimal(thresholdDecimal)),
        estimatedMinMinutes: etaMin,
        estimatedMaxMinutes: etaMax,
        deliveryCharge: deliveryChargeDecimal === null ? null : roundMoney(deliveryChargeDecimal),
        total: deliveryChargeDecimal === null ? null : roundMoney(group.subtotalDecimal.plus(deliveryChargeDecimal)),
      };

      return {
        shop: { id: group.shopId, name: group.shopName },
        shopId: group.shopId,
        shopName: group.shopName,
        branchId: group.branchId,
        branchName: group.branchName,
        items: group.items,
        subtotal: roundMoney(group.subtotalDecimal),
        deliveryAvailable: candidateMethods.length > 0,
        deliveryQuote,
        deliveryCharge: deliveryQuote.deliveryCharge,
        total: deliveryQuote.total,
      };
    });

    const subtotalDecimal = [...groups.values()].reduce((sum, group) => sum.plus(group.subtotalDecimal), new Prisma.Decimal(0));
    const deliveryCharge = allGroupsPriced ? roundMoney(cartDeliveryDecimal) : null;
    const total = allGroupsPriced ? roundMoney(subtotalDecimal.plus(cartDeliveryDecimal)) : null;

    return {
      groups: presented,
      itemCount,
      subtotal: roundMoney(subtotalDecimal),
      deliveryCharge,
      total,
    };
  }

  async addItem(customerId: string, dto: AddCartItemDto) {
    const quantity = new Prisma.Decimal(dto.quantity);
    if (!quantity.isFinite() || quantity.lte(0)) throw new BadRequestException('Quantity must be greater than zero.');

    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${customerId}::uuid FOR UPDATE`;
      const inventory = await tx.inventory.findUnique({
        where: { listingId_branchId: { listingId: dto.listingId, branchId: dto.branchId } },
        include: {
          listing: { select: { id: true, shopId: true, status: true, deletedAt: true, regularPrice: true, salePrice: true, saleStarts: true, saleEnds: true, shop: { select: { status: true, seller: { select: { status: true } } } }, variant: { select: { product: { select: { status: true, category: { select: { isActive: true, isRestricted: true } } } } } } } },
          branch: { select: { id: true, shopId: true, name: true, area: true, district: true, status: true, deliveryAvailable: true } },
        },
      });
      if (!inventory || !isVisible(inventory as unknown as InventoryVisibilityRow)) throw new NotFoundException('Listing inventory not found.');
      const liveAvailable = availableQuantity(inventory);
      if (quantity.gt(liveAvailable)) throw new ConflictException('Requested quantity exceeds available stock.');

      const price = currentPrice(inventory.listing);
      const cart = await tx.cart.upsert({ where: { customerId }, create: { customerId }, update: {} });
      const existing = await tx.cartItem.findUnique({ where: { cartId_inventoryId: { cartId: cart.id, inventoryId: inventory.id } } });
      if (existing) {
        const priceChanged = !price.equals(existing.acceptedUnitPrice);
        const stockChanged = !liveAvailable.equals(existing.acceptedAvailable);
        if (priceChanged || stockChanged) {
          throw new ConflictException('This cart item has a price or stock change. Review and acknowledge it before adding more.');
        }
        const nextQty = existing.quantity.plus(quantity);
        if (nextQty.gt(liveAvailable)) throw new ConflictException('Requested quantity exceeds available stock.');
        await tx.cartItem.update({
          where: { id: existing.id },
          data: { quantity: nextQty },
        });
      } else {
        const acceptedUnitPrice = dto.expectedUnitPrice === undefined
          ? price
          : new Prisma.Decimal(dto.expectedUnitPrice);
        await tx.cartItem.create({
          data: {
            cartId: cart.id,
            inventoryId: inventory.id,
            quantity,
            acceptedUnitPrice,
            acceptedAvailable: liveAvailable,
          },
        });
      }
    });

    return this.getCart(customerId);
  }

  async updateItem(customerId: string, itemId: string, dto: UpdateCartItemDto) {
    const quantity = new Prisma.Decimal(dto.quantity);
    if (!quantity.isFinite() || quantity.lte(0)) throw new BadRequestException('Quantity must be greater than zero.');

    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${customerId}::uuid FOR UPDATE`;
      const item = await tx.cartItem.findFirst({
        where: { id: itemId, cart: { customerId } },
        include: {
          inventory: {
            include: {
              listing: { select: { id: true, shopId: true, status: true, deletedAt: true, regularPrice: true, salePrice: true, saleStarts: true, saleEnds: true, shop: { select: { status: true, seller: { select: { status: true } } } }, variant: { select: { product: { select: { status: true, category: { select: { isActive: true, isRestricted: true } } } } } } } },
              branch: { select: { id: true, shopId: true, name: true, area: true, district: true, status: true, deliveryAvailable: true } },
            },
          },
        },
      });
      if (!item) throw new NotFoundException('Cart item not found.');
      const liveAvailable = availableQuantity(item.inventory);
      const price = currentPrice(item.inventory.listing);
      const acceptedPrice = new Prisma.Decimal(item.acceptedUnitPrice ?? 0);
      const acceptedAvailable = new Prisma.Decimal(item.acceptedAvailable ?? 0);
      const priceChanged = !price.equals(acceptedPrice);
      const stockChanged = !liveAvailable.equals(acceptedAvailable);
      if ((priceChanged || stockChanged) && !dto.acknowledgeChanges) {
        throw new ConflictException('Cart item price or availability changed; acknowledge changes first.');
      }
      if (quantity.gt(liveAvailable)) throw new ConflictException('Requested quantity exceeds available stock.');

      await tx.cartItem.update({
        where: { id: item.id },
        data: {
          quantity,
          acceptedUnitPrice: dto.acknowledgeChanges ? price : item.acceptedUnitPrice,
          acceptedAvailable: dto.acknowledgeChanges ? liveAvailable : item.acceptedAvailable,
        },
      });
    });

    return this.getCart(customerId);
  }

  async removeItem(customerId: string, itemId: string) {
    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cart: { customerId } },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Cart item not found.');
    await this.prisma.cartItem.delete({ where: { id: item.id } });
  }
}



