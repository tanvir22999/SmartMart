import {
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const RESERVATION_MINUTES = 15;

function reservationOpKey(customerId: string, reference: string, action: string) {
  const digest = createHash('sha256').update(customerId + ':' + reference + ':' + action).digest('hex');
  return 'reservation:' + digest;
}
type LockedInventory = { id: string; onHand: Prisma.Decimal; reserved: Prisma.Decimal };
type ReservationRow = {
  id: string; inventoryId: string; customerId: string; reference: string;
  quantity: Prisma.Decimal; status: 'RESERVED' | 'RELEASED' | 'FULFILLED' | 'EXPIRED';
  expiresAt: Date; sellerOrderId?: string | null; sellerOrderStatus?: string | null;
};

@Injectable()
export class InventoryReservationService implements OnModuleInit, OnModuleDestroy {
  private expiryTimer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    this.expiryTimer = setInterval(() => {
      void this.expireDueReservations().catch(() => undefined);
    }, 60_000);
    this.expiryTimer.unref();
    void this.expireDueReservations().catch(() => undefined);
  }

  onModuleDestroy() {
    if (this.expiryTimer) clearInterval(this.expiryTimer);
  }

  async reserve(customerId: string, inventoryId: string, quantityValue: number, reference: string) {
    const quantity = new Prisma.Decimal(quantityValue);
    const prior = await this.prisma.inventoryReservation.findUnique({
      where: { customerId_reference: { customerId, reference } },
    });
    if (prior) return this.assertReplay(prior, inventoryId, quantity);

    try {
      return await this.prisma.$transaction((tx) =>
        this.reserveInTransaction(tx, customerId, inventoryId, quantity, reference),
      );

    } catch (error) {
      const known = error as { code?: string };
      if (known.code === 'P2002') {
        const replay = await this.prisma.inventoryReservation.findUnique({
          where: { customerId_reference: { customerId, reference } },
        });
        if (replay) return this.assertReplay(replay, inventoryId, quantity);
      }
      throw error;
    }
  }

  /** Reserve stock using the caller's transaction so order rows, stock and ledger commit together. */
  async reserveInTransaction(
    tx: Prisma.TransactionClient,
    customerId: string,
    inventoryId: string,
    quantityValue: Prisma.Decimal | string | number,
    reference: string,
    options: { orderItemId?: string; expiresAt?: Date } = {},
  ) {
    const quantity = new Prisma.Decimal(quantityValue);
    const duplicate = await tx.inventoryReservation.findUnique({
      where: { customerId_reference: { customerId, reference } },
    });
    if (duplicate) return this.assertReplay(duplicate, inventoryId, quantity);

    const rows = await tx.$queryRawUnsafe<LockedInventory[]>(
      'SELECT i."id", i."onHand", i."reserved" FROM "Inventory" i JOIN "Listing" l ON l."id" = i."listingId" JOIN "Shop" s ON s."id" = l."shopId" JOIN "ShopBranch" b ON b."id" = i."branchId" WHERE i."id" = $1::uuid AND l."status" = $2::"ListingStatus" AND l."deletedAt" IS NULL AND s."status" = $3::"ShopStatus" AND b."status" = $4::"ShopStatus" FOR UPDATE OF i',
      inventoryId, 'ACTIVE', 'ACTIVE', 'ACTIVE',
    );
    const inventory = rows[0];
    if (!inventory) throw new NotFoundException('Active inventory not found.');
    const lockedDuplicate = await tx.inventoryReservation.findUnique({
      where: { customerId_reference: { customerId, reference } },
    });
    if (lockedDuplicate) return this.assertReplay(lockedDuplicate, inventoryId, quantity);

    const available = inventory.onHand.minus(inventory.reserved);
    if (available.lessThan(quantity)) {
      throw new ConflictException({
        code: 'STOCK_INSUFFICIENT',
        message: 'Insufficient available stock.',
        available: available.toNumber(),
        requested: quantity.toNumber(),
      });
    }

    const now = new Date();
    const expiresAt = options.expiresAt ?? new Date(now.getTime() + RESERVATION_MINUTES * 60_000);
    const reservation = await tx.inventoryReservation.create({
      data: {
        inventoryId, customerId, reference, quantity, expiresAt,
        ...(options.orderItemId ? { orderItemId: options.orderItemId } : {}),
      },
    });
    await tx.inventory.update({
      where: { id: inventoryId },
      data: { reserved: { increment: quantity } },
    });
    await tx.stockMovement.create({
      data: {
        inventoryId, type: 'RESERVE', onHandDelta: 0, reservedDelta: quantity,
        onHandAfter: inventory.onHand, source: 'ORDER',
        reason: 'Order stock reservation',
        opKey: reservationOpKey(customerId, reference, 'reserve'),
        actorId: customerId,
      },
    });
    return { reservation, replayed: false, availableAfter: available.minus(quantity).toNumber() };
  }

  async release(customerId: string, reservationId: string) {
    return this.prisma.$transaction(
      (tx) => this.releaseInTransaction(tx, customerId, reservationId),
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  /** Release a reservation inside a parent order transaction. */
  async releaseInTransaction(tx: Prisma.TransactionClient, customerId: string, reservationId: string) {
    const rows = await tx.$queryRawUnsafe<ReservationRow[]>(
      'SELECT r."id", r."inventoryId", r."customerId", r."reference", r."quantity", r."status", r."expiresAt", so."id" AS "sellerOrderId", so."status" AS "sellerOrderStatus" FROM "InventoryReservation" r LEFT JOIN "OrderItem" oi ON oi."id" = r."orderItemId" LEFT JOIN "SellerOrder" so ON so."id" = oi."sellerOrderId" WHERE r."id" = $1::uuid AND r."customerId" = $2::uuid FOR UPDATE OF r',
      reservationId, customerId,
    );
    const reservation = rows[0];
    if (!reservation) throw new NotFoundException('Reservation not found.');
    if (reservation.status === 'RELEASED' || reservation.status === 'EXPIRED') {
      return { reservation, replayed: true };
    }
    if (reservation.status === 'FULFILLED') throw new ConflictException('A fulfilled reservation cannot be released.');

    const inventory = await this.lockInventory(tx, reservation.inventoryId);
    const expired = reservation.expiresAt <= new Date() &&
      (!reservation.sellerOrderId || reservation.sellerOrderStatus === 'PLACED');
    const status = expired ? 'EXPIRED' : 'RELEASED';
    const updated = await tx.inventoryReservation.update({
      where: { id: reservation.id }, data: { status, releasedAt: new Date() },
    });
    await tx.inventory.update({
      where: { id: inventory.id }, data: { reserved: { decrement: reservation.quantity } },
    });
    await tx.stockMovement.create({
      data: {
        inventoryId: inventory.id, type: 'RELEASE', onHandDelta: 0,
        reservedDelta: reservation.quantity.negated(), onHandAfter: inventory.onHand,
        source: expired ? 'SYSTEM' : 'ORDER',
        reason: expired ? 'Reservation expired' : 'Reservation cancelled',
        opKey: reservationOpKey(reservation.customerId, reservation.reference, 'release'),
        actorId: expired ? null : customerId,
      },
    });
    return { reservation: updated, replayed: false };
  }

  async fulfill(sellerId: string, reservationId: string) {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRawUnsafe<Array<ReservationRow & { sellerId: string }>>(
        'SELECT r."id", r."inventoryId", r."customerId", r."reference", r."quantity", r."status", r."expiresAt", s."sellerId", so."id" AS "sellerOrderId", so."status" AS "sellerOrderStatus" FROM "InventoryReservation" r JOIN "Inventory" i ON i."id" = r."inventoryId" JOIN "Listing" l ON l."id" = i."listingId" JOIN "Shop" s ON s."id" = l."shopId" LEFT JOIN "OrderItem" oi ON oi."id" = r."orderItemId" LEFT JOIN "SellerOrder" so ON so."id" = oi."sellerOrderId" WHERE r."id" = $1::uuid FOR UPDATE OF r',
        reservationId,
      );
      const reservation = rows[0];
      if (!reservation || reservation.sellerId !== sellerId) throw new NotFoundException('Reservation not found.');
      if (reservation.status === 'FULFILLED') return { reservation, replayed: true };
      if (reservation.status !== 'RESERVED') throw new ConflictException('Reservation is no longer active.');

      const inventory = await this.lockInventory(tx, reservation.inventoryId);
      if (reservation.sellerOrderStatus === 'CANCELLED' || reservation.sellerOrderStatus === 'REJECTED') {
        throw new ConflictException('A cancelled or rejected order reservation cannot be fulfilled.');
      }
      if (reservation.expiresAt <= new Date() && (!reservation.sellerOrderId || reservation.sellerOrderStatus === 'PLACED')) {
        await tx.inventoryReservation.update({
          where: { id: reservation.id }, data: { status: 'EXPIRED', releasedAt: new Date() },
        });
        await tx.inventory.update({
          where: { id: inventory.id }, data: { reserved: { decrement: reservation.quantity } },
        });
        await tx.stockMovement.create({
          data: {
            inventoryId: inventory.id, type: 'RELEASE', onHandDelta: 0,
            reservedDelta: reservation.quantity.negated(), onHandAfter: inventory.onHand,
            source: 'SYSTEM', reason: 'Reservation expired before fulfilment',
            opKey: reservationOpKey(reservation.customerId, reservation.reference, 'release'),
          },
        });
        return { reservationId, expired: true, replayed: false };
      }

      const nextOnHand = inventory.onHand.minus(reservation.quantity);
      const nextReserved = inventory.reserved.minus(reservation.quantity);
      if (nextOnHand.isNegative() || nextReserved.isNegative()) {
        throw new ConflictException('Inventory reservation integrity check failed.');
      }
      const updated = await tx.inventoryReservation.update({
        where: { id: reservation.id }, data: { status: 'FULFILLED', fulfilledAt: new Date() },
      });
      await tx.inventory.update({
        where: { id: inventory.id }, data: { onHand: nextOnHand, reserved: nextReserved },
      });
      await tx.stockMovement.create({
        data: {
          inventoryId: inventory.id, type: 'SALE',
          onHandDelta: reservation.quantity.negated(), reservedDelta: reservation.quantity.negated(),
          onHandAfter: nextOnHand, source: 'ORDER', reason: 'Reserved order fulfilled',
          opKey: reservationOpKey(reservation.customerId, reservation.reference, 'fulfill'),
          actorId: sellerId,
        },
      });
      return { reservation: updated, replayed: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async expireDueReservations() {
    let expiredCount = 0;
    for (let batch = 0; batch < 10; batch += 1) {
      const count = await this.prisma.$transaction(async (tx) => {
        const due = await tx.$queryRawUnsafe<ReservationRow[]>(
          'SELECT r."id", r."inventoryId", r."customerId", r."reference", r."quantity", r."status", r."expiresAt", oi."sellerOrderId", so."status" AS "sellerOrderStatus" FROM "InventoryReservation" r LEFT JOIN "OrderItem" oi ON oi."id" = r."orderItemId" LEFT JOIN "SellerOrder" so ON so."id" = oi."sellerOrderId" WHERE r."status" = $1::"ReservationStatus" AND r."expiresAt" <= NOW() AND (r."orderItemId" IS NULL OR so."status" IN ($2::"SellerOrderStatus", $3::"SellerOrderStatus")) ORDER BY r."expiresAt", r."id" LIMIT 100 FOR UPDATE OF r SKIP LOCKED',
          'RESERVED', 'PLACED', 'CANCELLED',
        );
        for (const reservation of due) {
          if (reservation.sellerOrderId) {
            await tx.sellerOrder.updateMany({
              where: { id: reservation.sellerOrderId, status: 'PLACED' },
              data: { status: 'CANCELLED' },
            });
            const parent = await tx.sellerOrder.findUnique({
              where: { id: reservation.sellerOrderId }, select: { orderId: true },
            });
            if (parent) {
              const activeSiblings = await tx.sellerOrder.count({
                where: { orderId: parent.orderId, status: { not: 'CANCELLED' } },
              });
              if (activeSiblings === 0) {
                await tx.customerOrder.update({ where: { id: parent.orderId }, data: { status: 'CANCELLED' } });
              }
            }
          }
          const inventory = await this.lockInventory(tx, reservation.inventoryId);
          await tx.inventoryReservation.update({
            where: { id: reservation.id }, data: { status: 'EXPIRED', releasedAt: new Date() },
          });
          await tx.inventory.update({
            where: { id: inventory.id }, data: { reserved: { decrement: reservation.quantity } },
          });
          await tx.stockMovement.create({
            data: {
              inventoryId: inventory.id, type: 'RELEASE', onHandDelta: 0,
              reservedDelta: reservation.quantity.negated(), onHandAfter: inventory.onHand,
              source: 'SYSTEM', reason: 'Reservation expired',
              opKey: reservationOpKey(reservation.customerId, reservation.reference, 'release'),
            },
          });
        }
        return due.length;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
      expiredCount += count;
      if (count < 100) break;
    }
    return { expiredCount };
  }

  private async lockInventory(tx: Prisma.TransactionClient, inventoryId: string) {
    const rows = await tx.$queryRawUnsafe<LockedInventory[]>(
      'SELECT "id", "onHand", "reserved" FROM "Inventory" WHERE "id" = $1::uuid FOR UPDATE',
      inventoryId,
    );
    if (!rows[0]) throw new NotFoundException('Inventory not found.');
    return rows[0];
  }

  private assertReplay(
    reservation: { inventoryId: string; quantity: Prisma.Decimal; status: string },
    inventoryId: string,
    quantity: Prisma.Decimal,
  ) {
    if (reservation.inventoryId !== inventoryId || !reservation.quantity.equals(quantity)) {
      throw new ConflictException('This reservation reference was already used for a different request.');
    }
    return { reservation, replayed: true };
  }
}
