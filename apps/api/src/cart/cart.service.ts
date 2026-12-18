import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto.js';

const cartInclude = {
  items: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    include: {
      inventory: {
        include: {
          branch: { include: { deliverySettings: { select: { methods: true } } } },
          listing: {
            include: {
              shop: { include: { seller: { select: { status: true } } } },
              variant: { include: { product: { include: { category: true } } } },
              media: {
                where: { type: 'IMAGE' },
                orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
                take: 1,
                select: { id: true, altText: true },
              },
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
    shopId: string;
    shop: { status: string; seller: { status: string } };
    variant: { product: { status: string; category: { isActive: boolean; isRestricted: boolean } } };
  };
  branch: { id: string; shopId: string; name: string; area: string; district: string; status: string; deliveryAvailable: boolean };
};

function currentPrice(listing: ListingPriceFields): Prisma.Decimal {
  const now = new Date();
  const saleIsLive = listing.salePrice !== null &&
    (listing.saleStarts === null || listing.saleStarts <= now) &&
    (listing.saleEnds === null || listing.saleEnds > now);
  return saleIsLive ? listing.salePrice! : listing.regularPrice;
}

function isPublic(row: InventoryVisibilityRow): boolean {
  const { listing, branch } = row;
  return listing.status === 'ACTIVE' &&
    listing.deletedAt === null &&
    listing.shop.status === 'ACTIVE' &&
    listing.shop.seller.status === 'APPROVED' &&
    listing.variant.product.status === 'ACTIVE' &&
    listing.variant.product.category.isActive &&
    !listing.variant.product.category.isRestricted &&
    branch.status === 'ACTIVE' &&
    branch.shopId === listing.shopId;
}

function availableQuantity(row: Pick<InventoryVisibilityRow, 'onHand' | 'reserved'>): Prisma.Decimal {
  const available = row.onHand.minus(row.reserved);
  return available.lt(0) ? new Prisma.Decimal(0) : available;
}

function roundMoney(value: Prisma.Decimal): number {
  return Number(value.toDecimalPlaces(2).toFixed(2));
}

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async getCart(customerId: string) {
    const cart = await this.prisma.cart.findUnique({
      where: { customerId },
      include: cartInclude,
    });
    if (!cart) return { groups: [], itemCount: 0, subtotal: 0, deliveryCharge: null, total: null };

    const groups = new Map<string, {
      shop: { id: string; name: string };
      items: Array<Record<string, unknown>>;
      subtotalDecimal: Prisma.Decimal;
      deliveryAvailable: boolean;
    }>();
    let itemCount = 0;

    for (const item of cart.items) {
      const inventory = item.inventory;
      const { listing, branch } = inventory;
      const visible = isPublic(inventory);
      const available = visible
        ? availableQuantity(inventory)
        : new Prisma.Decimal(0);
      const price = visible ? currentPrice(listing) : null;
      const priceChanged = price !== null && !price.equals(item.acceptedUnitPrice);
      const stockChanged = !available.equals(item.acceptedAvailable);
      const quantityExceedsStock = item.quantity.greaterThan(available);
      const unavailable = !visible || available.lte(0);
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
        branchId: branch.id,
        quantity: Number(item.quantity),
        unitPrice: price === null ? null : Number(price),
        acceptedUnitPrice: Number(item.acceptedUnitPrice),
        currentAvailable: Number(available),
        acceptedAvailable: Number(item.acceptedAvailable),
        lineSubtotal,
        priceChanged,
        stockChanged,
        requiresAcknowledgement,
        quantityExceedsStock,
        unavailable,
        eligibleForCheckout,
        title: listing.title,
        productName: {
          nameEn: listing.variant.product.nameEn,
          nameBn: listing.variant.product.nameBn,
        },
        shop: { id: listing.shop.id, name: listing.shop.name },
        branch: {
          id: branch.id,
          name: branch.name,
          area: branch.area,
          district: branch.district,
          deliveryAvailable: branch.deliveryAvailable,
          deliveryMethods: branch.deliverySettings?.methods ?? [],
        },
        image: image ? { id: image.id, altText: image.altText, url: `/api/v1/files/listing-media/${image.id}` } : null,
      };
      let group = groups.get(listing.shopId);
      if (!group) {
        group = {
          shop: { id: listing.shop.id, name: listing.shop.name },
          items: [],
          subtotalDecimal: new Prisma.Decimal(0),
          deliveryAvailable: branch.deliveryAvailable,
        };
        groups.set(listing.shopId, group);
      }
      group.items.push(view);
      group.deliveryAvailable = group.deliveryAvailable && branch.deliveryAvailable;
      if (lineSubtotalDecimal !== null) group.subtotalDecimal = group.subtotalDecimal.plus(lineSubtotalDecimal);
      itemCount += 1;
    }

    const presented = [...groups.values()].map((group) => ({
      shop: group.shop,
      items: group.items,
      subtotal: roundMoney(group.subtotalDecimal),
      deliveryAvailable: group.deliveryAvailable,
      // No branch-level delivery-fee configuration exists yet; never fabricate it.
      deliveryCharge: null as number | null,
      total: null as number | null,
    }));
    const subtotalDecimal = [...groups.values()].reduce((sum, group) => sum.plus(group.subtotalDecimal), new Prisma.Decimal(0));
    return {
      groups: presented,
      itemCount,
      subtotal: roundMoney(subtotalDecimal),
      deliveryCharge: null as number | null,
      total: null as number | null,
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
          branch: true,
          listing: {
            include: {
              shop: { include: { seller: { select: { status: true } } } },
              variant: { include: { product: { include: { category: true } } } },
            },
          },
        },
      });
      if (!inventory || !isPublic(inventory)) throw new NotFoundException('This shop offer is no longer available.');

      const available = availableQuantity(inventory);
      if (available.lte(0) || quantity.greaterThan(available)) {
        throw new ConflictException(`Only ${available.toString()} units are currently available at this branch.`);
      }

      const cart = await tx.cart.upsert({
        where: { customerId },
        create: { customerId },
        update: {},
      });
      const price = currentPrice(inventory.listing);
      const existing = await tx.cartItem.findUnique({
        where: { cartId_inventoryId: { cartId: cart.id, inventoryId: inventory.id } },
      });
      if (existing) {
        const priceChanged = !price.equals(existing.acceptedUnitPrice);
        const stockChanged = !available.equals(existing.acceptedAvailable);
        if (priceChanged || stockChanged) {
          throw new ConflictException('This cart item has a price or stock change. Review and acknowledge it before adding more.');
        }
        const nextQuantity = existing.quantity.plus(quantity);
        if (nextQuantity.greaterThan(available)) {
          throw new ConflictException(`Only ${available.toString()} units are currently available at this branch.`);
        }
        await tx.cartItem.update({
          where: { id: existing.id },
          data: { quantity: nextQuantity },
        });
      } else {
        const acceptedPrice = dto.expectedUnitPrice === undefined
          ? price
          : new Prisma.Decimal(dto.expectedUnitPrice);
        await tx.cartItem.create({
          data: {
            cartId: cart.id,
            inventoryId: inventory.id,
            quantity,
            acceptedUnitPrice: acceptedPrice,
            acceptedAvailable: available,
          },
        });
      }
    });
    return this.getCart(customerId);
  }

  async updateItem(customerId: string, itemId: string, dto: UpdateCartItemDto) {
    const quantity = new Prisma.Decimal(dto.quantity);
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${customerId}::uuid FOR UPDATE`;
      const item = await tx.cartItem.findFirst({
        where: { id: itemId, cart: { customerId } },
        include: { inventory: { include: {
          branch: true,
          listing: {
            include: {
              shop: { include: { seller: { select: { status: true } } } },
              variant: { include: { product: { include: { category: true } } } },
            },
          },
        } } },
      });
      if (!item) throw new NotFoundException('Cart item not found.');
      if (!isPublic(item.inventory)) throw new ConflictException('This listing is no longer available. Remove it from your cart.');
      const available = availableQuantity(item.inventory);
      if (available.lte(0) || quantity.greaterThan(available)) {
        throw new ConflictException(`Reduce the quantity to ${available.toString()} or remove this item.`);
      }
      const price = currentPrice(item.inventory.listing);
      await tx.cartItem.update({
        where: { id: item.id },
        data: {
          quantity,
          ...(dto.acknowledgeChanges ? { acceptedUnitPrice: price, acceptedAvailable: available } : {}),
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
