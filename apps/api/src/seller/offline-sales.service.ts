import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { effectiveUnitPrice } from '../common/pricing.js';
import { CreateOfflineSaleDto, ListOfflineSalesQueryDto } from './dto/offline-sale.dto.js';

function movementKey(sellerId: string, reference: string, inventoryId: string) {
  const digest = createHash('sha256')
    .update(sellerId + ':' + reference + ':' + inventoryId)
    .digest('hex');
  return 'offline-sale:' + digest;
}

@Injectable()
export class OfflineSalesService {
  constructor(private readonly prisma: PrismaService) {}

  async record(sellerId: string, dto: CreateOfflineSaleDto) {
    const normalized = this.normalize(dto);
    const previous = await this.prisma.offlineSale.findUnique({
      where: { sellerId_reference: { sellerId, reference: dto.reference } },
      include: { lines: true },
    });
    if (previous) return this.assertReplay(previous, dto, normalized);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const duplicate = await tx.offlineSale.findUnique({
          where: { sellerId_reference: { sellerId, reference: dto.reference } },
          include: { lines: true },
        });
        if (duplicate) return this.assertReplay(duplicate, dto, normalized);

        const branch = await tx.shopBranch.findFirst({
          where: {
            id: dto.branchId,
            status: 'ACTIVE',
            shop: { sellerId, status: 'ACTIVE' },
          },
          select: { id: true },
        });
        if (!branch) throw new NotFoundException('Active shop branch not found.');

        // Lock every inventory row in stable order. Reservation and offline-sale
        // transactions use the same row lock, so they cannot sell the same unit.
        const inventoryIds = normalized.map((line) => line.inventoryId).sort();
        for (const inventoryId of inventoryIds) {
          await tx.$queryRaw<Array<{ id: string }>>`
            SELECT "id" FROM "Inventory" WHERE "id" = ${inventoryId}::uuid FOR UPDATE
          `;
        }

        const inventories = await tx.inventory.findMany({
          where: {
            id: { in: inventoryIds },
            branchId: dto.branchId,
            listing: {
              deletedAt: null,
              status: 'ACTIVE',
              shop: { sellerId, status: 'ACTIVE' },
            },
            branch: { status: 'ACTIVE' },
          },
          select: {
            id: true,
            onHand: true,
            reserved: true,
            priceOverride: true,
            lowStockThreshold: true,
            listing: {
              select: {
                sku: true,
                title: true,
                salePrice: true,
                saleStarts: true,
                saleEnds: true,
                regularPrice: true,
                variant: { select: { product: { select: { nameEn: true, nameBn: true } } } },
              },
            },
          },
        });
        if (inventories.length !== normalized.length) {
          throw new NotFoundException('One or more products are not available at this branch.');
        }
        const byId = new Map(inventories.map((item) => [item.id, item]));
        const prepared = normalized.map((line) => {
          const inventory = byId.get(line.inventoryId);
          if (!inventory) throw new NotFoundException('Inventory not found.');
          const onHand = new Prisma.Decimal(inventory.onHand);
          const reserved = new Prisma.Decimal(inventory.reserved);
          const quantity = new Prisma.Decimal(line.quantity);
          const available = onHand.minus(reserved);
          if (available.lessThan(quantity)) {
            throw new ConflictException({
              code: 'STOCK_INSUFFICIENT',
              message: 'Sale quantity exceeds available stock. Reserved units cannot be sold.',
              inventoryId: inventory.id,
              onHand: onHand.toNumber(),
              reserved: reserved.toNumber(),
              available: available.toNumber(),
              requested: quantity.toNumber(),
            });
          }
          const currentPrice = effectiveUnitPrice(inventory.listing, inventory.priceOverride);
          const unitPrice = line.unitPrice === undefined
            ? currentPrice
            : new Prisma.Decimal(line.unitPrice);
          const lineTotal = quantity.mul(unitPrice).toDecimalPlaces(2);
          const productName = inventory.listing.title
            || inventory.listing.variant.product.nameEn
            || inventory.listing.variant.product.nameBn
            || 'Product';
          return { inventory, onHand, reserved, quantity, unitPrice, requestedUnitPrice: line.unitPrice, lineTotal, productName };
        });

        const totalAmount = prepared.reduce(
          (sum, line) => sum.plus(line.lineTotal),
          new Prisma.Decimal(0),
        ).toDecimalPlaces(2);
        const sale = await tx.offlineSale.create({
          data: {
            sellerId,
            branchId: dto.branchId,
            reference: dto.reference,
            totalAmount,
            lines: {
              create: prepared.map((line) => ({
                inventoryId: line.inventory.id,
                productName: line.productName,
                sku: line.inventory.listing.sku,
                quantity: line.quantity,
                unitPrice: line.unitPrice,
                requestedUnitPrice: line.requestedUnitPrice === undefined ? null : new Prisma.Decimal(line.requestedUnitPrice),
                lineTotal: line.lineTotal,
              })),
            },
          },
          include: { lines: true },
        });

        for (const line of prepared) {
          const nextOnHand = line.onHand.minus(line.quantity);
          const nextAvailable = nextOnHand.minus(line.reserved);
          await tx.inventory.update({
            where: { id: line.inventory.id },
            data: {
              onHand: nextOnHand,
              lowStockAlertActive: nextAvailable.lessThanOrEqualTo(line.inventory.lowStockThreshold),
            },
          });
          await tx.stockMovement.create({
            data: {
              inventoryId: line.inventory.id,
              type: 'SALE_OFFLINE',
              onHandDelta: line.quantity.negated(),
              reservedDelta: 0,
              onHandAfter: nextOnHand,
              reason: 'Offline sale ' + sale.id,
              source: 'OFFLINE',
              opKey: movementKey(sellerId, dto.reference, line.inventory.id),
              actorId: sellerId,
            },
          });
        }

        return {
          sale,
          replayed: false,
          items: prepared.map((line) => ({
            inventoryId: line.inventory.id,
            onHandAfter: line.onHand.minus(line.quantity).toNumber(),
            reserved: line.reserved.toNumber(),
            availableAfter: line.onHand.minus(line.quantity).minus(line.reserved).toNumber(),
          })),
        };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
    } catch (error) {
      const known = error as { code?: string };
      if (known.code === 'P2002') {
        const replay = await this.prisma.offlineSale.findUnique({
          where: { sellerId_reference: { sellerId, reference: dto.reference } },
          include: { lines: true },
        });
        if (replay) return this.assertReplay(replay, dto, normalized);
      }
      throw error;
    }
  }



  async list(sellerId: string, query: ListOfflineSalesQueryDto) {
    const from = query.from ? this.dateBoundary(query.from, false) : undefined;
    const to = query.to ? this.dateBoundary(query.to, true) : undefined;
    if (from && to && from > to) {
      throw new BadRequestException('The start date must be on or before the end date.');
    }

    const where: Prisma.OfflineSaleWhereInput = {
      sellerId,
      ...(from || to ? { soldAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
      ...(query.branchId ? { branchId: query.branchId } : {}),
      ...(query.product ? { lines: { some: { productName: { contains: query.product.trim(), mode: 'insensitive' } } } } : {}),
    };
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const [items, total, grouped] = await Promise.all([
      this.prisma.offlineSale.findMany({
        where,
        orderBy: [{ soldAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          branch: { select: { name: true } },
          lines: { select: { id: true, productName: true, sku: true, quantity: true, unitPrice: true, lineTotal: true } },
        },
      }),
      this.prisma.offlineSale.count({ where }),
      this.prisma.offlineSale.groupBy({
        by: ['status'],
        where,
        _sum: { totalAmount: true },
        _count: { _all: true },
      }),
    ]);
    const completed = grouped.find((entry) => entry.status === 'COMPLETED');
    const voided = grouped.find((entry) => entry.status === 'VOIDED');
    return {
      items,
      total,
      page,
      pageSize,
      totals: {
        recordCount: total,
        completedCount: completed?._count._all ?? 0,
        voidedCount: voided?._count._all ?? 0,
        completedAmount: Number(completed?._sum.totalAmount ?? 0),
        voidedAmount: Number(voided?._sum.totalAmount ?? 0),
      },
    };
  }

  private dateBoundary(value: string, endOfDay: boolean) {
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
    const normalized = dateOnly
      ? value + (endOfDay ? 'T23:59:59.999+06:00' : 'T00:00:00.000+06:00')
      : value;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('A valid date range is required.');
    }
    return date;
  }

  async voidSale(sellerId: string, saleId: string, reason: string) {
    const normalizedReason = reason.trim();
    if (!normalizedReason) throw new BadRequestException('A void reason is required.');
    if (normalizedReason.length > 500) throw new BadRequestException('Void reason must be 500 characters or fewer.');

    return this.prisma.$transaction(async (tx) => {
      const lockedSale = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "OfflineSale"
        WHERE "id" = ${saleId}::uuid AND "sellerId" = ${sellerId}::uuid
        FOR UPDATE
      `;
      if (!lockedSale.length) throw new NotFoundException('Offline sale not found.');
      const sale = await tx.offlineSale.findUniqueOrThrow({
        where: { id: saleId },
        include: { lines: true },
      });

      if (sale.status === 'VOIDED') {
        if (sale.voidReason !== normalizedReason) {
          throw new ConflictException('This sale was already voided with a different reason.');
        }
        return { sale, replayed: true };
      }

      const ageMs = Date.now() - sale.soldAt.getTime();
      if (ageMs > 7 * 24 * 60 * 60 * 1000) {
        throw new BadRequestException({
          code: 'SALE_TOO_OLD_TO_VOID',
          message: 'Sales older than 7 days must be corrected through a documented stock adjustment.',
        });
      }

      const grouped = new Map<string, Prisma.Decimal>();
      for (const line of sale.lines) {
        grouped.set(line.inventoryId, (grouped.get(line.inventoryId) ?? new Prisma.Decimal(0)).plus(line.quantity));
      }
      const inventoryIds = [...grouped.keys()].sort();
      for (const inventoryId of inventoryIds) {
        await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "Inventory" WHERE "id" = ${inventoryId}::uuid FOR UPDATE
        `;
      }

      const inventories = await tx.inventory.findMany({
        where: { id: { in: inventoryIds }, listing: { shop: { sellerId } } },
        select: { id: true, onHand: true, reserved: true, lowStockThreshold: true },
      });
      if (inventories.length !== inventoryIds.length) {
        throw new ConflictException('A sale inventory record is no longer available; stock was not changed.');
      }

      for (const inventory of inventories) {
        const quantity = grouped.get(inventory.id)!;
        const nextOnHand = new Prisma.Decimal(inventory.onHand).plus(quantity);
        const available = nextOnHand.minus(inventory.reserved);
        await tx.inventory.update({
          where: { id: inventory.id },
          data: {
            onHand: nextOnHand,
            lowStockAlertActive: available.lessThanOrEqualTo(inventory.lowStockThreshold),
          },
        });
        const digest = createHash('sha256')
          .update(sellerId + ':' + sale.id + ':' + inventory.id)
          .digest('hex');
        await tx.stockMovement.create({
          data: {
            inventoryId: inventory.id,
            type: 'RETURN',
            onHandDelta: quantity,
            reservedDelta: 0,
            onHandAfter: nextOnHand,
            reason: 'Voided offline sale ' + sale.id,
            source: 'OFFLINE',
            opKey: 'offline-void:' + digest,
            actorId: sellerId,
          },
        });
      }

      const updated = await tx.offlineSale.update({
        where: { id: sale.id },
        data: { status: 'VOIDED', voidedAt: new Date(), voidReason: normalizedReason },
        include: { lines: true },
      });
      return { sale: updated, replayed: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  private normalize(dto: CreateOfflineSaleDto) {
    if (new Set(dto.items.map((item) => item.inventoryId)).size !== dto.items.length) {
      throw new BadRequestException('Each inventory item may appear only once in a sale.');
    }
    return dto.items
      .map((item) => ({
        inventoryId: item.inventoryId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      }))
      .sort((a, b) => a.inventoryId.localeCompare(b.inventoryId));
  }

  private assertReplay(
    sale: { id: string; branchId: string; totalAmount: Prisma.Decimal; lines: Array<{ inventoryId: string; quantity: Prisma.Decimal; unitPrice: Prisma.Decimal; requestedUnitPrice: Prisma.Decimal | null }> },
    dto: CreateOfflineSaleDto,
    normalized: ReturnType<OfflineSalesService['normalize']>,
  ) {
    const lines = [...sale.lines].sort((a, b) => a.inventoryId.localeCompare(b.inventoryId));
    const matches = sale.branchId === dto.branchId
      && lines.length === normalized.length
      && lines.every((line, index) => {
        const requested = normalized[index];
        return line.inventoryId === requested.inventoryId
          && line.quantity.equals(requested.quantity)
          && ((requested.unitPrice === undefined && line.requestedUnitPrice === null)
            || (requested.unitPrice !== undefined && line.requestedUnitPrice?.equals(requested.unitPrice) === true));
      });
    if (!matches) throw new ConflictException('This sale reference was already used for a different request.');
    return { sale, replayed: true };
  }
}
