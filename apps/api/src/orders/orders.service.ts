import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { CustomerOrderStatus, DeliveryMethod } from '../generated/prisma/enums.js';
import { InventoryReservationService } from '../seller/reservation.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';

type AddressSnapshot = {
  recipient: string; phone: string; district: string; area: string; line: string;
  lat: number | null; lng: number | null;
};
type LockedInventory = { id: string; onHand: Prisma.Decimal; reserved: Prisma.Decimal };
type DeliveryZoneSnapshot = {
  id: string; method: DeliveryMethod; district: string; area: string; deliveryFee: Prisma.Decimal;
  freeDeliveryThreshold: Prisma.Decimal | null; estimatedMinMinutes: number | null;
  estimatedMaxMinutes: number | null; isActive: boolean;
};
type CheckoutInventory = {
  id: string; listingId: string; branchId: string; onHand: Prisma.Decimal; reserved: Prisma.Decimal;
  deliveryException: { blockedMethods: DeliveryMethod[] } | null;
  branch: {
    id: string; shopId: string; status: string; deliveryAvailable: boolean;
    deliverySettings: {
      methods: DeliveryMethod[]; cashOnDeliveryEnabled: boolean; defaultFreeDeliveryThreshold: Prisma.Decimal | null;
      estimatedMinMinutes: number | null; estimatedMaxMinutes: number | null;
      zones: DeliveryZoneSnapshot[];
    } | null;
  };
  listing: {
    id: string; shopId: string; sku: string; title: string; condition: string; isPreorder: boolean; status: string; deletedAt: Date | null;
    regularPrice: Prisma.Decimal; salePrice: Prisma.Decimal | null; saleStarts: Date | null; saleEnds: Date | null;
    warranty: string | null; returnDays: number | null; returnPolicy: string | null;
    shop: { id: string; sellerId: string; status: string; seller: { status: string } };
    variant: {
      variantKey: string; attributes: Prisma.JsonValue; unit: string;
      product: {
        id: string; nameEn: string; nameBn: string | null; status: string;
        category: { isActive: boolean; isRestricted: boolean };
      };
    };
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
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const ORDER_STATUSES = new Set(['PLACED', 'CONFIRMED', 'PROCESSING', 'READY_FOR_DELIVERY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']);

function livePrice(
  listing: Pick<CheckoutInventory['listing'], 'regularPrice' | 'salePrice' | 'saleStarts' | 'saleEnds'>,
  now: Date,
) {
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

function customerOrderView<T extends {
  customerId: string; requestHash: string;
  sellerOrders: Array<{
    sellerId: string; branchId: string | null;
    items: Array<{ inventoryId: string; listingIdSnapshot: string }>;
    [key: string]: unknown;
  }>;
}>(order: T) {
  const { customerId: _customerId, requestHash: _requestHash, ...visible } = order;
  return {
    ...visible,
    sellerOrders: order.sellerOrders.map((sellerOrder) => {
      const { sellerId: _sellerId, branchId: _branchId, items, ...sellerVisible } = sellerOrder;
      return {
        ...sellerVisible,
        items: items.map(({ inventoryId: _inventoryId, listingIdSnapshot: _listingId, ...item }) => item),
      };
    }),
  };
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reservations: InventoryReservationService,
  ) {}

  async checkout(customerId: string, dto: CreateOrderDto) {
    const confirmed = dto.confirmGrandTotal !== undefined;
    const sortedChoices = [...dto.deliveries].sort((left, right) => (left.shopId ?? left.branchId ?? '').localeCompare(right.shopId ?? right.branchId ?? ''));
    const requestHash = confirmed ? hash({
      addressId: dto.addressId ?? null,
      deliveries: sortedChoices,
      confirmGrandTotal: dto.confirmGrandTotal,
      quoteFingerprint: dto.quoteFingerprint ?? null,
    }) : null;

    return this.prisma.$transaction(async (tx) => {
      // Serialize this customer's cart mutation and idempotency-key checks.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${customerId}::uuid FOR UPDATE`;
      const customer = await tx.user.findUnique({
        where: { id: customerId }, select: { phoneVerifiedAt: true },
      });
      if (!customer?.phoneVerifiedAt) {
        throw new BadRequestException({ code: 'PHONE_NOT_VERIFIED', message: 'Verify your phone number before checkout.' });
      }

      if (confirmed && requestHash) {
        const replay = await tx.customerOrder.findUnique({
          where: { customerId_idempotencyKey: { customerId, idempotencyKey: dto.idempotencyKey } },
          include: { sellerOrders: { include: { shop: { select: { id: true, name: true, slug: true } }, items: true } } },
        });
        if (replay) {
          if (replay.requestHash !== requestHash) {
            throw new ConflictException({
              code: 'IDEMPOTENCY_KEY_REUSED',
              message: 'This idempotency key was already used with a different checkout payload.',
            });
          }
          return { order: customerOrderView(replay), replayed: true };
        }
      }

      const cartHeader = await tx.cart.findUnique({ where: { customerId }, select: { id: true } });
      if (!cartHeader) throw new BadRequestException('Your cart is empty.');
      // Lock cart lines as well: the legacy remove endpoint deletes a line without locking the User row.
      await tx.$queryRaw`SELECT "id" FROM "CartItem" WHERE "cartId" = ${cartHeader.id}::uuid ORDER BY "id" FOR SHARE`;
      const cart = await tx.cart.findUnique({ where: { customerId }, include: checkoutCartInclude });
      if (!cart?.items.length) throw new BadRequestException('Your cart is empty.');
      const items = cart.items as CartRow[];
      const shopIds = [...new Set(items.map((item) => item.inventory.listing.shopId))].sort();
      const cartBranchToShop = new Map(items.map((item) => [item.inventory.branchId, item.inventory.listing.shopId]));
      const choices = new Map<string, DeliveryMethod>();
      for (const choice of dto.deliveries) {
        if (choice.shopId && choice.branchId) {
          throw new BadRequestException('Specify either shopId or legacy branchId, not both.');
        }
        const shopId = choice.shopId ?? (choice.branchId ? cartBranchToShop.get(choice.branchId) : undefined);
        if (!shopId) throw new BadRequestException('A delivery choice must reference a shop in the current cart.');
        const previous = choices.get(shopId);
        if (previous && previous !== choice.method) {
          throw new BadRequestException('All branches in one shop must use the same delivery method.');
        }
        choices.set(shopId, choice.method);
      }
      if (choices.size !== shopIds.length || shopIds.some((id) => !choices.has(id))) {
        throw new BadRequestException('Choose exactly one delivery method for every shop in your cart.');
      }

      const branchIds = [...new Set(items.map((item) => item.inventory.branchId))].sort();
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

      const inventoryIds = items.map((item) => item.inventoryId).sort();
      const locked = await tx.$queryRaw<LockedInventory[]>`
        SELECT i."id", i."onHand", i."reserved"
        FROM "Inventory" i JOIN "Listing" l ON l."id" = i."listingId"
        WHERE i."id" IN (${Prisma.join(inventoryIds.map((id) => Prisma.sql`${id}::uuid`))})
        ORDER BY i."id" FOR UPDATE OF i, l
      `;
      const stockById = new Map(locked.map((row) => [row.id, row]));
      const now = new Date();
      type BranchGroup = {
        shopId: string; branchId: string; method: DeliveryMethod; items: CartRow[];
        subtotal: Prisma.Decimal; fee: Prisma.Decimal; zone: DeliveryZoneSnapshot | null;
        min: number | null; max: number | null;
      };
      const branchGroups = new Map<string, BranchGroup>();
      for (const item of items) {
        const inventory = item.inventory;
        if (inventory.listing.isPreorder) {
          throw new ConflictException({ code: 'PREORDER_REQUIRES_SELLER_CONFIRMATION', message: 'Pre-order items are not yet supported by standard stock checkout.' });
        }
        const stock = stockById.get(inventory.id);
        if (!stock || !publicInventory(inventory)) {
          throw new ConflictException({ code: 'ITEM_UNAVAILABLE', inventoryId: inventory.id, message: 'A cart item is no longer available.' });
        }
        const available = stock.onHand.minus(stock.reserved);
        const price = livePrice(inventory.listing, now);
        if (available.lt(item.quantity)) {
          throw new ConflictException({
            code: 'STOCK_INSUFFICIENT', inventoryId: inventory.id,
            available: available.toFixed(3), requested: item.quantity.toFixed(3),
          });
        }
        if (!price.equals(item.acceptedUnitPrice) || !available.equals(item.acceptedAvailable)) {
          throw new ConflictException({
            code: 'CART_ACKNOWLEDGEMENT_REQUIRED',
            message: 'Price or available stock changed. Review and acknowledge the updated cart before checkout.',
          });
        }

        const shopId = inventory.listing.shopId;
        const method = choices.get(shopId);
        if (!method) throw new BadRequestException('Choose a delivery method for every shop.');
        const settings = inventory.branch.deliverySettings;
        if (!settings || !settings.methods.includes(method)) {
          throw new ConflictException({ code: 'DELIVERY_METHOD_UNAVAILABLE', shopId, availableMethods: settings?.methods ?? [] });
        }
        if (!settings.cashOnDeliveryEnabled) {
          throw new ConflictException({ code: 'COD_NOT_ENABLED', shopId, message: 'Cash on delivery is not enabled by this shop.' });
        }
        if (inventory.deliveryException?.blockedMethods.includes(method)) {
          throw new ConflictException({
            code: 'PRODUCT_DELIVERY_EXCEPTION', shopId,
            availableMethods: settings.methods.filter((candidate) => candidate === 'PICKUP'),
            message: 'The selected delivery method is blocked for an item in this shop.',
          });
        }

        let zone: DeliveryZoneSnapshot | null = null;
        let min: number | null = settings.estimatedMinMinutes;
        let max: number | null = settings.estimatedMaxMinutes;
        if (method !== 'PICKUP') {
          if (!inventory.branch.deliveryAvailable || !address) {
            throw new ConflictException({ code: 'PICKUP_ONLY', shopId, availableMethods: settings.methods.includes('PICKUP') ? ['PICKUP'] : [] });
          }
          zone = settings.zones.find((candidate) =>
            candidate.isActive && candidate.method === method &&
            normalize(candidate.district) === normalize(address!.district) &&
            normalize(candidate.area) === normalize(address!.area)) ?? null;
          if (!zone) {
            throw new ConflictException({
              code: 'PICKUP_ONLY', shopId,
              availableMethods: settings.methods.includes('PICKUP') ? ['PICKUP'] : [],
              message: 'The address is outside this shop delivery area. Only pickup may be available.',
            });
          }
          min = zone.estimatedMinMinutes ?? settings.estimatedMinMinutes;
          max = zone.estimatedMaxMinutes ?? settings.estimatedMaxMinutes;
        }
        const group = branchGroups.get(inventory.branchId) ?? {
          shopId, branchId: inventory.branchId, method, items: [],
          subtotal: new Prisma.Decimal(0), fee: new Prisma.Decimal(0), zone, min, max,
        };
        group.items.push(item);
        group.subtotal = group.subtotal.plus(money(price.mul(item.quantity)));
        group.zone = zone;
        group.min = min;
        group.max = max;
        branchGroups.set(inventory.branchId, group);
      }

      const shopGroups = new Map<string, {
        method: DeliveryMethod; branches: BranchGroup[]; subtotal: Prisma.Decimal; fee: Prisma.Decimal;
      }>();
      for (const branchGroup of branchGroups.values()) {
        const settings = branchGroup.items[0].inventory.branch.deliverySettings;
        if (branchGroup.method !== 'PICKUP') {
          if (!settings || !branchGroup.zone) {
            throw new ConflictException({ code: 'PICKUP_ONLY', shopId: branchGroup.shopId, availableMethods: ['PICKUP'] });
          }
          const threshold = branchGroup.zone.freeDeliveryThreshold ?? settings.defaultFreeDeliveryThreshold;
          branchGroup.fee = threshold !== null && branchGroup.subtotal.gte(threshold)
            ? new Prisma.Decimal(0) : new Prisma.Decimal(branchGroup.zone.deliveryFee);
        }
        const shop = shopGroups.get(branchGroup.shopId) ?? {
          method: branchGroup.method, branches: [], subtotal: new Prisma.Decimal(0), fee: new Prisma.Decimal(0),
        };
        shop.branches.push(branchGroup);
        shop.subtotal = shop.subtotal.plus(branchGroup.subtotal);
        shop.fee = shop.fee.plus(branchGroup.fee);
        shopGroups.set(branchGroup.shopId, shop);
      }

      const subtotal = [...shopGroups.values()].reduce((sum, shop) => sum.plus(shop.subtotal), new Prisma.Decimal(0));
      const deliveryFee = [...shopGroups.values()].reduce((sum, shop) => sum.plus(shop.fee), new Prisma.Decimal(0));
      const grandTotal = money(subtotal.plus(deliveryFee));
      const quoteFingerprint = hash({
        customerId,
        address: address ?? null,
        items: items.map((item) => ({
          cartItemId: item.id, inventoryId: item.inventoryId, quantity: item.quantity.toString(),
          available: stockById.get(item.inventoryId)!.onHand.minus(stockById.get(item.inventoryId)!.reserved).toString(),
          unitPrice: livePrice(item.inventory.listing, now).toFixed(2),
          shopId: item.inventory.listing.shopId, branchId: item.inventory.branchId,
          listingId: item.inventory.listing.id, sku: item.inventory.listing.sku,
          listingTitle: item.inventory.listing.title, condition: item.inventory.listing.condition,
          productId: item.inventory.listing.variant.product.id,
          productNameEn: item.inventory.listing.variant.product.nameEn,
          productNameBn: item.inventory.listing.variant.product.nameBn,
          variantKey: item.inventory.listing.variant.variantKey,
          variantAttributes: item.inventory.listing.variant.attributes,
          unit: item.inventory.listing.variant.unit,
          warranty: item.inventory.listing.warranty,
          returnDays: item.inventory.listing.returnDays,
          returnPolicy: item.inventory.listing.returnPolicy,
        })).sort((left, right) => left.inventoryId.localeCompare(right.inventoryId)),
        shops: [...shopGroups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([shopId, shop]) => ({
          shopId, method: shop.method, subtotal: money(shop.subtotal).toFixed(2), fee: money(shop.fee).toFixed(2),
          branches: shop.branches.sort((a, b) => a.branchId.localeCompare(b.branchId)).map((branch) => ({
            branchId: branch.branchId, fee: money(branch.fee).toFixed(2),
            min: branch.min, max: branch.max, zoneId: branch.zone?.id ?? null,
          })),
        })),
      });

      const quote = {
        subtotal: money(subtotal).toFixed(2),
        deliveryFee: money(deliveryFee).toFixed(2),
        grandTotal: grandTotal.toFixed(2),
        shops: [...shopGroups.entries()].map(([shopId, shop]) => ({
          shopId, method: shop.method,
          subtotal: money(shop.subtotal).toFixed(2), deliveryFee: money(shop.fee).toFixed(2),
          total: money(shop.subtotal.plus(shop.fee)).toFixed(2),
          branches: shop.branches.map((branch) => ({
            branchId: branch.branchId, deliveryFee: money(branch.fee).toFixed(2),
            estimatedMinMinutes: branch.min, estimatedMaxMinutes: branch.max,
          })),
        })),
        // Legacy branch-level alias for the existing customer client; new clients use shops.
        branches: [...branchGroups.values()].map((branch) => ({
          branchId: branch.branchId, method: branch.method,
          subtotal: money(branch.subtotal).toFixed(2), deliveryFee: money(branch.fee).toFixed(2),
          total: money(branch.subtotal.plus(branch.fee)).toFixed(2),
          estimatedMinMinutes: branch.min, estimatedMaxMinutes: branch.max,
        })),
        quoteFingerprint,
      };
      if (!confirmed) return { requiresConfirmation: true, quote };

      if (!dto.quoteFingerprint || dto.quoteFingerprint !== quoteFingerprint ||
          !new Prisma.Decimal(dto.confirmGrandTotal!).equals(grandTotal)) {
        throw new ConflictException({
          code: 'ORDER_QUOTE_CHANGED',
          message: 'The checkout quote changed. Review the latest total and confirm again.',
          currentQuote: quote,
        });
      }
      if (!requestHash) throw new BadRequestException('Invalid checkout confirmation.');

      const order = await tx.customerOrder.create({
        data: {
          customerId, idempotencyKey: dto.idempotencyKey, requestHash,
          ...(address ? { addressSnapshot: address as unknown as Prisma.InputJsonValue } : {}),
          paymentMethod: 'COD', paymentStatus: 'UNPAID',
          subtotal: money(subtotal), deliveryFee: money(deliveryFee), grandTotal,
          sellerOrders: {
            create: [...shopGroups.entries()].map(([shopId, shop]) => {
              const first = shop.branches[0].items[0].inventory;
              const branchSnapshots = shop.branches.map((branch) => ({
                branchId: branch.branchId, deliveryFee: money(branch.fee).toFixed(2),
                estimatedMinMinutes: branch.min, estimatedMaxMinutes: branch.max,
                zoneId: branch.zone?.id ?? null,
              }));
              return {
                sellerId: first.listing.shop.sellerId,
                shopId,
                branchId: shop.branches.length === 1 ? shop.branches[0].branchId : null,
                deliveryMethod: shop.method,
                subtotal: money(shop.subtotal), deliveryFee: money(shop.fee),
                total: money(shop.subtotal.plus(shop.fee)),
                deliverySnapshot: {
                  method: shop.method, branches: branchSnapshots,
                  address: address ?? null,
                } as Prisma.InputJsonValue,
                recipientSnapshot: shop.method === 'PICKUP' ? null : address!.recipient,
                phoneSnapshot: shop.method === 'PICKUP' ? null : address!.phone,
                districtSnapshot: shop.method === 'PICKUP' ? null : address!.district,
                areaSnapshot: shop.method === 'PICKUP' ? null : address!.area,
                addressLineSnapshot: shop.method === 'PICKUP' ? null : address!.line,
                addressLatSnapshot: shop.method === 'PICKUP' || address?.lat == null ? null : address.lat,
                addressLngSnapshot: shop.method === 'PICKUP' || address?.lng == null ? null : address.lng,
                estimatedMinMinutes: shop.branches.every((branch) => branch.min === shop.branches[0].min) ? shop.branches[0].min : null,
                estimatedMaxMinutes: shop.branches.every((branch) => branch.max === shop.branches[0].max) ? shop.branches[0].max : null,
                items: {
                  create: shop.branches.flatMap((branch) => branch.items.map((item) => {
                    const listing = item.inventory.listing;
                    const price = livePrice(listing, now);
                    return {
                      inventoryId: item.inventoryId, listingIdSnapshot: listing.id,
                      productNameSnapshot: listing.variant.product.nameEn,
                      listingTitleSnapshot: listing.title, skuSnapshot: listing.sku,
                      productNameBnSnapshot: listing.variant.product.nameBn,
                      variantSnapshot: {
                        variantKey: listing.variant.variantKey,
                        attributes: listing.variant.attributes,
                        unit: listing.variant.unit,
                      } as Prisma.InputJsonValue,
                      warrantySnapshot: listing.warranty,
                      returnDaysSnapshot: listing.returnDays,
                      returnPolicySnapshot: listing.returnPolicy,
                      unitPrice: price, quantity: item.quantity,
                      lineTotal: money(price.mul(item.quantity)),
                    };
                  })),
                },
              };
            }),
          },
        },
        include: { sellerOrders: { include: { shop: { select: { id: true, name: true, slug: true } }, items: true } } },
      });

      // Reservations, movements and all parent/child order rows share this transaction.
      const expiresAt = new Date(now.getTime() + 24 * 60 * 60_000);
      for (const sellerOrder of order.sellerOrders) {
        for (const line of sellerOrder.items) {
          await this.reservations.reserveInTransaction(
            tx, customerId, line.inventoryId, line.quantity, line.id,
            { orderItemId: line.id, expiresAt },
          );
        }
      }
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      return { order: customerOrderView(order), replayed: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async collectCod(sellerId: string, sellerOrderId: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "SellerOrder" WHERE "id" = ${sellerOrderId}::uuid AND "sellerId" = ${sellerId}::uuid FOR UPDATE`;
      const sellerOrder = await tx.sellerOrder.findFirst({
        where: { id: sellerOrderId, sellerId },
        include: { order: { select: { id: true, paymentMethod: true } } },
      });
      if (!sellerOrder) throw new NotFoundException('Seller order not found.');
      if (sellerOrder.order.paymentMethod !== 'COD') {
        throw new ConflictException('This order is not payable by cash on delivery.');
      }
      if (sellerOrder.paymentStatus === 'PAID') {
        return { sellerOrderId, paymentStatus: 'PAID', replayed: true };
      }
      if (sellerOrder.status !== 'DELIVERED') {
        throw new ConflictException('COD can be collected only after the order is delivered or picked up.');
      }
      await tx.sellerOrder.update({
        where: { id: sellerOrderId },
        data: { paymentStatus: 'PAID', codCollectedAt: new Date(), codCollectedById: sellerId },
      });
      const pending = await tx.sellerOrder.count({
        where: { orderId: sellerOrder.order.id, paymentStatus: { not: 'PAID' } },
      });
      if (pending === 0) {
        await tx.customerOrder.update({
          where: { id: sellerOrder.order.id }, data: { paymentStatus: 'PAID' },
        });
      }
      return { sellerOrderId, paymentStatus: 'PAID', replayed: false, parentPaid: pending === 0 };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async getCodSummary(sellerId: string) {
    const groups = await this.prisma.sellerOrder.groupBy({
      by: ['paymentStatus'],
      where: { sellerId, order: { paymentMethod: 'COD' } },
      _sum: { total: true },
      _count: { _all: true },
    });
    const collected = groups.find((group) => group.paymentStatus === 'PAID');
    const pending = groups.find((group) => group.paymentStatus === 'UNPAID');
    return {
      collected: { orderCount: collected?._count._all ?? 0, amount: (collected?._sum.total ?? new Prisma.Decimal(0)).toFixed(2) },
      pending: { orderCount: pending?._count._all ?? 0, amount: (pending?._sum.total ?? new Prisma.Decimal(0)).toFixed(2) },
    };
  }

  async cancelSellerOrder(customerId: string, orderId: string, sellerOrderId: string, reason: string) {
    return this.prisma.$transaction(async (tx) => {
      const initial = await tx.sellerOrder.findFirst({
        where: { id: sellerOrderId, orderId, order: { customerId } },
        select: { id: true, orderId: true, status: true },
      });
      if (!initial) throw new NotFoundException('Order not found.');

      // Keep the lock order consistent with reservation expiry: reservations -> seller order -> parent order -> inventory.
      const reservationRefs = await tx.inventoryReservation.findMany({
        where: { orderItem: { sellerOrderId }, status: 'RESERVED' },
        select: { id: true }, orderBy: { id: 'asc' },
      });
      if (reservationRefs.length) {
        await tx.$queryRaw`SELECT "id" FROM "InventoryReservation" WHERE "id" IN (${Prisma.join(reservationRefs.map((row) => Prisma.sql`${row.id}::uuid`))}) ORDER BY "id" FOR UPDATE`;
      }
      await tx.$queryRaw`SELECT "id" FROM "SellerOrder" WHERE "id" = ${sellerOrderId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT "id" FROM "CustomerOrder" WHERE "id" = ${orderId}::uuid AND "customerId" = ${customerId}::uuid FOR UPDATE`;

      const lockedOrder = await tx.sellerOrder.findFirst({
        where: { id: sellerOrderId, orderId, order: { customerId } },
        select: { id: true, orderId: true, status: true },
      });
      if (!lockedOrder) throw new NotFoundException('Order not found.');
      const alreadyCancelled = lockedOrder.status === 'CANCELLED';
      if (!alreadyCancelled && !['PLACED', 'ACCEPTED', 'PROCESSING'].includes(lockedOrder.status)) {
        throw new ConflictException('This seller order can no longer be cancelled by the customer.');
      }

      const activeReservations = await tx.inventoryReservation.findMany({
        where: { orderItem: { sellerOrderId }, status: 'RESERVED' },
        select: { id: true }, orderBy: { id: 'asc' },
      });
      for (const reservation of activeReservations) {
        await this.reservations.releaseInTransaction(tx, customerId, reservation.id);
      }
      if (!alreadyCancelled) {
        await tx.sellerOrder.update({
          where: { id: sellerOrderId },
          data: {
            status: 'CANCELLED', cancelledAt: new Date(),
            cancelledById: customerId, cancelReason: reason.trim(),
          },
        });
      }
      const remaining = await tx.sellerOrder.count({
        where: { orderId, status: { not: 'CANCELLED' } },
      });
      if (remaining === 0) {
        await tx.customerOrder.update({ where: { id: orderId }, data: { status: 'CANCELLED' } });
      }
      return {
        sellerOrderId, cancelled: true, replayed: alreadyCancelled,
        releasedReservations: activeReservations.length,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async listOrders(
    customerId: string, page = 1, limit = 20,
    filters: { status?: string; from?: string; to?: string } = {},
  ) {
    if (!Number.isFinite(page) || !Number.isFinite(limit)) throw new BadRequestException('Page and limit must be valid numbers.');
    if (filters.status && !ORDER_STATUSES.has(filters.status)) throw new BadRequestException('Invalid order status filter.');
    const safePage = Math.max(1, Math.floor(page));
    const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
    const createdAt: Prisma.DateTimeFilter = {};
    if (filters.from) {
      const from = new Date(filters.from);
      if (!Number.isFinite(from.getTime())) throw new BadRequestException('Invalid from date.');
      createdAt.gte = from;
    }
    if (filters.to) {
      const to = new Date(filters.to);
      if (!Number.isFinite(to.getTime())) throw new BadRequestException('Invalid to date.');
      createdAt.lte = to;
    }
    if (createdAt.gte && createdAt.lte && createdAt.gte > createdAt.lte) {
      throw new BadRequestException('The from date must not be after the to date.');
    }
    const where: Prisma.CustomerOrderWhereInput = {
      customerId,
      ...(filters.status ? { status: filters.status as CustomerOrderStatus } : {}),
      ...(Object.keys(createdAt).length ? { createdAt } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.customerOrder.findMany({
        where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (safePage - 1) * safeLimit, take: safeLimit,
        include: { sellerOrders: { include: { shop: { select: { id: true, name: true, slug: true } }, items: true } } },
      }),
      this.prisma.customerOrder.count({ where }),
    ]);
    return {
      items: items.map((order) => customerOrderView(order)),
      page: safePage, limit: safeLimit, total, hasMore: safePage * safeLimit < total,
    };
  }

  async getOrder(customerId: string, orderId: string) {
    const order = await this.prisma.customerOrder.findFirst({
      where: { id: orderId, customerId },
      include: { sellerOrders: { include: { shop: { select: { id: true, name: true, slug: true } }, items: true } } },
    });
    if (!order) throw new NotFoundException('Order not found.');
    return customerOrderView(order);
  }
}
