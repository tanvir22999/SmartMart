import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { DeliveryMethod } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';

type AddressSnapshot = {
  recipient: string; phone: string; district: string; area: string; line: string;
  lat: number | null; lng: number | null;
};
type LockedInventory = { id: string; onHand: Prisma.Decimal; reserved: Prisma.Decimal };
type DeliveryZoneSnapshot = {
  method: DeliveryMethod; district: string; area: string; deliveryFee: Prisma.Decimal;
  freeDeliveryThreshold: Prisma.Decimal | null; estimatedMinMinutes: number | null;
  estimatedMaxMinutes: number | null; isActive: boolean;
};
type CheckoutInventory = {
  id: string; listingId: string; branchId: string; onHand: Prisma.Decimal; reserved: Prisma.Decimal;
  deliveryException: { blockedMethods: DeliveryMethod[] } | null;
  branch: {
    id: string; shopId: string; status: string; deliveryAvailable: boolean;
    deliverySettings: {
      methods: DeliveryMethod[]; defaultFreeDeliveryThreshold: Prisma.Decimal | null;
      estimatedMinMinutes: number | null; estimatedMaxMinutes: number | null;
      zones: DeliveryZoneSnapshot[];
    } | null;
  };
  listing: {
    id: string; shopId: string; sku: string; title: string; status: string; deletedAt: Date | null;
    regularPrice: Prisma.Decimal; salePrice: Prisma.Decimal | null; saleStarts: Date | null; saleEnds: Date | null;
    shop: { id: string; sellerId: string; status: string; seller: { status: string } };
    variant: { product: { nameEn: string; status: string; category: { isActive: boolean; isRestricted: boolean } } };
  };
};
type CartRow = {
  id: string; inventoryId: string; quantity: Prisma.Decimal;
  acceptedUnitPrice: Prisma.Decimal; acceptedAvailable: Prisma.Decimal;
  inventory: CheckoutInventory;
};
const checkoutCartInclude = {
  items: { include: { inventory: {
    include: {
      branch: { include: { deliverySettings: { include: { zones: true } } } },
      deliveryException: true,
      listing: { include: {
        shop: { include: { seller: { select: { status: true } } } },
        variant: { include: { product: { include: { category: true } } } },
      } },
    },
  } } },
} satisfies Prisma.CartInclude;

const money = (value: Prisma.Decimal) => value.toDecimalPlaces(2);
const normalize = (value: string) => value.trim().normalize('NFKC').toLocaleLowerCase('en');

function livePrice(listing: Pick<CheckoutInventory['listing'], 'regularPrice' | 'salePrice' | 'saleStarts' | 'saleEnds'>) {
  const now = new Date();
  return listing.salePrice && (!listing.saleStarts || listing.saleStarts <= now) &&
    (!listing.saleEnds || listing.saleEnds > now) ? listing.salePrice : listing.regularPrice;
}

function publicInventory(row: CheckoutInventory) {
  const { listing, branch } = row;
  return listing.status === 'ACTIVE' && listing.deletedAt === null &&
    listing.shop.status === 'ACTIVE' && listing.shop.seller.status === 'APPROVED' &&
    listing.variant.product.status === 'ACTIVE' &&
    listing.variant.product.category.isActive && !listing.variant.product.category.isRestricted &&
    branch.status === 'ACTIVE' && branch.shopId === listing.shopId;
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async checkout(customerId: string, dto: CreateOrderDto) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize this customer's checkouts; the idempotency key makes retries safe.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${customerId}::uuid FOR UPDATE`;
      const replay = await tx.customerOrder.findUnique({
        where: { customerId_idempotencyKey: { customerId, idempotencyKey: dto.idempotencyKey } },
        include: { sellerOrders: { include: { items: true } } },
      });
      if (replay) return { order: replay, replayed: true };

      const cart = await tx.cart.findUnique({
        where: { customerId },
        include: checkoutCartInclude,
      });
      if (!cart?.items.length) throw new BadRequestException('Your cart is empty.');

      const branchIds = [...new Set(cart.items.map((item) => item.inventory.branchId))].sort();
      const choices = new Map(dto.deliveries.map((choice) => [choice.branchId, choice.method]));
      if (choices.size !== branchIds.length || branchIds.some((id) => !choices.has(id))) {
        throw new BadRequestException('Choose exactly one delivery method for every branch in your cart.');
      }

      // Branch locks serialize checkout against seller delivery-settings updates.
      await tx.$queryRaw`SELECT "id" FROM "ShopBranch" WHERE "id" IN (${Prisma.join(branchIds.map((id) => Prisma.sql`${id}::uuid`))}) ORDER BY "id" FOR UPDATE`;

      const needsAddress = [...choices.values()].some((method) => method !== 'PICKUP');
      let address: AddressSnapshot | null = null;
      if (needsAddress) {
        if (!dto.addressId) throw new BadRequestException('Choose a saved delivery address.');
        const rows = await tx.$queryRaw<AddressSnapshot[]>`
          SELECT "recipient", "phone", "district", "area", "line",
            ST_Y("location"::geometry) AS "lat", ST_X("location"::geometry) AS "lng"
          FROM "CustomerAddress"
          WHERE "id" = ${dto.addressId}::uuid AND "userId" = ${customerId}::uuid AND "deletedAt" IS NULL
          FOR SHARE
        `;
        address = rows[0] ?? null;
        if (!address) throw new NotFoundException('Saved delivery address not found.');
      }

      // Lock inventory and listing rows in stable order before checking the final stock/price.
      const inventoryIds = cart.items.map((item) => item.inventoryId).sort();
      const locked = await tx.$queryRaw<LockedInventory[]>`
        SELECT i."id", i."onHand", i."reserved"
        FROM "Inventory" i
        JOIN "Listing" l ON l."id" = i."listingId"
        WHERE i."id" IN (${Prisma.join(inventoryIds.map((id) => Prisma.sql`${id}::uuid`))})
        ORDER BY i."id"
        FOR UPDATE OF i, l
      `;
      const stockById = new Map(locked.map((row) => [row.id, row]));
      const branchGroups = new Map<string, { items: CartRow[]; subtotal: Prisma.Decimal; fee: Prisma.Decimal; method: DeliveryMethod; zone: DeliveryZoneSnapshot | null; min: number | null; max: number | null }>();
      let orderSubtotal = new Prisma.Decimal(0);
      let deliveryTotal = new Prisma.Decimal(0);

      for (const item of cart.items as CartRow[]) {
        const inventory = item.inventory;
        const stock = stockById.get(inventory.id);
        if (!stock || !publicInventory(inventory)) throw new ConflictException('A cart item is no longer available. Refresh your cart.');
        const available = stock.onHand.minus(stock.reserved);
        const price = livePrice(inventory.listing);
        if (available.lt(item.quantity)) throw new ConflictException(`Insufficient stock for ${inventory.listing.title}. Available: ${available.toString()}.`);
        if (!price.equals(item.acceptedUnitPrice) || !available.equals(item.acceptedAvailable)) {
          throw new ConflictException('Price or stock changed. Review and acknowledge the updated cart before placing your order.');
        }
        const branchId = inventory.branchId;
        const method = choices.get(branchId);
        if (!method) throw new BadRequestException('Choose a delivery method for every branch.');
        const settings = inventory.branch.deliverySettings;
        if (!settings || !settings.methods.includes(method)) {
          throw new ConflictException('The selected delivery method is not enabled for one of the branches.');
        }
        if (inventory.deliveryException?.blockedMethods.includes(method)) {
          throw new ConflictException(`Delivery method is unavailable for ${inventory.listing.title}.`);
        }

        let zone: DeliveryZoneSnapshot | null = null;
        let fee = new Prisma.Decimal(0);
        let min: number | null = settings.estimatedMinMinutes;
        let max: number | null = settings.estimatedMaxMinutes;
        if (method !== 'PICKUP') {
          if (!inventory.branch.deliveryAvailable || !address) throw new ConflictException('This branch does not support the selected delivery method.');
          zone = settings.zones.find((candidate) =>
            candidate.isActive && candidate.method === method &&
            normalize(candidate.district) === normalize(address!.district) &&
            normalize(candidate.area) === normalize(address!.area)) ?? null;
          if (!zone) throw new ConflictException(`Delivery is not available in ${address.area}, ${address.district} for this branch.`);
          const threshold = zone.freeDeliveryThreshold ?? settings.defaultFreeDeliveryThreshold;
          const lineAmount = money(price.mul(item.quantity));
          const prior = branchGroups.get(branchId);
          const nextSubtotal = (prior?.subtotal ?? new Prisma.Decimal(0)).plus(lineAmount);
          fee = threshold !== null && nextSubtotal.gte(threshold) ? new Prisma.Decimal(0) : new Prisma.Decimal(zone.deliveryFee);
          min = zone.estimatedMinMinutes ?? settings.estimatedMinMinutes;
          max = zone.estimatedMaxMinutes ?? settings.estimatedMaxMinutes;
        }
        const group = branchGroups.get(branchId) ?? { items: [], subtotal: new Prisma.Decimal(0), fee, method, zone, min, max };
        group.items.push(item);
        group.subtotal = group.subtotal.plus(money(price.mul(item.quantity)));
        group.fee = fee;
        group.method = method;
        group.zone = zone;
        group.min = min;
        group.max = max;
        branchGroups.set(branchId, group);
      }

      // Re-evaluate free delivery after the complete branch subtotal is known.
      for (const [branchId, group] of branchGroups) {
        if (group.method !== 'PICKUP') {
          const settings = group.items[0].inventory.branch.deliverySettings;
          const zone = group.zone;
          if (!settings || !zone) throw new ConflictException('Delivery configuration changed. Review checkout again.');
          const threshold = zone.freeDeliveryThreshold ?? settings.defaultFreeDeliveryThreshold;
          group.fee = threshold !== null && group.subtotal.gte(threshold)
            ? new Prisma.Decimal(0) : new Prisma.Decimal(zone.deliveryFee);
        }
        orderSubtotal = orderSubtotal.plus(group.subtotal);
        deliveryTotal = deliveryTotal.plus(group.fee);
      }

      const calculatedGrandTotal = money(orderSubtotal.plus(deliveryTotal));
      if (dto.confirmGrandTotal === undefined) {
        return {
          requiresConfirmation: true,
          quote: {
            subtotal: money(orderSubtotal).toFixed(2),
            deliveryFee: money(deliveryTotal).toFixed(2),
            grandTotal: calculatedGrandTotal.toFixed(2),
            branches: [...branchGroups.entries()].map(([branchId, group]) => ({
              branchId,
              method: group.method,
              subtotal: money(group.subtotal).toFixed(2),
              deliveryFee: money(group.fee).toFixed(2),
              total: money(group.subtotal.plus(group.fee)).toFixed(2),
              estimatedMinMinutes: group.min,
              estimatedMaxMinutes: group.max,
            })),
          },
        };
      }
      const confirmedGrandTotal = new Prisma.Decimal(dto.confirmGrandTotal);
      if (!confirmedGrandTotal.isFinite() || !confirmedGrandTotal.equals(calculatedGrandTotal)) {
        throw new ConflictException({
          code: 'ORDER_TOTAL_CHANGED',
          message: 'The order total changed. Review the latest quote and confirm again.',
          currentGrandTotal: calculatedGrandTotal.toFixed(2),
        });
      }

      const now = new Date();
      const order = await tx.customerOrder.create({
        data: {
          customerId, idempotencyKey: dto.idempotencyKey,
          paymentMethod: 'COD', paymentStatus: 'UNPAID',
          subtotal: money(orderSubtotal), deliveryFee: money(deliveryTotal),
          grandTotal: money(orderSubtotal.plus(deliveryTotal)),
          sellerOrders: {
            create: [...branchGroups.entries()].map(([branchId, group]) => {
              const first = group.items[0].inventory;
              return {
                sellerId: first.listing.shop.sellerId,
                shopId: first.listing.shopId,
                branchId,
                deliveryMethod: group.method,
                subtotal: money(group.subtotal), deliveryFee: money(group.fee),
                total: money(group.subtotal.plus(group.fee)),
                recipientSnapshot: group.method === 'PICKUP' ? null : address!.recipient,
                phoneSnapshot: group.method === 'PICKUP' ? null : address!.phone,
                districtSnapshot: group.method === 'PICKUP' ? null : address!.district,
                areaSnapshot: group.method === 'PICKUP' ? null : address!.area,
                addressLineSnapshot: group.method === 'PICKUP' ? null : address!.line,
                addressLatSnapshot: group.method === 'PICKUP' || address?.lat == null ? null : address.lat,
                addressLngSnapshot: group.method === 'PICKUP' || address?.lng == null ? null : address.lng,
                estimatedMinMinutes: group.min,
                estimatedMaxMinutes: group.max,
                items: { create: group.items.map((item) => ({
                  inventoryId: item.inventoryId,
                  listingIdSnapshot: item.inventory.listingId,
                  productNameSnapshot: item.inventory.listing.variant.product.nameEn,
                  listingTitleSnapshot: item.inventory.listing.title,
                  skuSnapshot: item.inventory.listing.sku,
                  unitPrice: livePrice(item.inventory.listing),
                  quantity: item.quantity,
                  lineTotal: money(livePrice(item.inventory.listing).mul(item.quantity)),
                })) },
              };
            }),
          },
        },
        include: { sellerOrders: { include: { items: true } } },
      });

      // Commit stock in the same transaction as order creation. Each inventory row is already locked.
      for (const sellerOrder of order.sellerOrders) {
        for (const line of sellerOrder.items) {
          const stock = stockById.get(line.inventoryId)!;
          const after = stock.onHand.minus(line.quantity);
          await tx.inventory.update({ where: { id: line.inventoryId }, data: { onHand: { decrement: line.quantity } } });
          await tx.stockMovement.create({
            data: {
              inventoryId: line.inventoryId, type: 'SALE',
              onHandDelta: line.quantity.negated(), reservedDelta: new Prisma.Decimal(0),
              onHandAfter: after, source: 'ORDER', reason: 'Customer COD order placed',
              opKey: `order:${order.id}:${line.id}`, actorId: customerId,
            },
          });
          await tx.inventoryReservation.create({
            data: {
              inventoryId: line.inventoryId, customerId, reference: line.id,
              quantity: line.quantity, status: 'FULFILLED', expiresAt: now, fulfilledAt: now,
            },
          });
          stock.onHand = after;
        }
      }

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      return { order, replayed: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async listOrders(customerId: string, page = 1, limit = 20) {
    const safePage = Math.max(1, Math.floor(page));
    const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
    const [items, total] = await this.prisma.$transaction([
      this.prisma.customerOrder.findMany({
        where: { customerId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (safePage - 1) * safeLimit, take: safeLimit,
        include: { sellerOrders: { include: { items: true } } },
      }),
      this.prisma.customerOrder.count({ where: { customerId } }),
    ]);
    return { items, page: safePage, limit: safeLimit, total, hasMore: safePage * safeLimit < total };
  }

  async getOrder(customerId: string, orderId: string) {
    const order = await this.prisma.customerOrder.findFirst({
      where: { id: orderId, customerId },
      include: { sellerOrders: { include: { items: true } } },
    });
    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }
}
