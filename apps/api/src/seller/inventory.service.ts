import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AdjustStockDto,
  InventoryQueryDto,
  StockMovementQueryDto,
  WriteOffStockDto,
} from './dto/inventory.dto.js';

const LOW_STOCK_THRESHOLD = 5;

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, query: InventoryQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.InventoryWhereInput = {
      listing: {
        deletedAt: null,
        shop: { sellerId: userId },
      },
      ...(query.branchId ? { branchId: query.branchId } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.inventory.findMany({
        where,
        select: {
          id: true,
          listingId: true,
          branchId: true,
          onHand: true,
          reserved: true,
          lowStockThreshold: true,
          lowStockAlertActive: true,
          updatedAt: true,
          branch: { select: { id: true, name: true, area: true, district: true } },
          listing: {
            select: {
              id: true,
              sku: true,
              title: true,
              status: true,
              regularPrice: true,
              salePrice: true,
              variant: {
                select: {
                  product: { select: { nameEn: true, nameBn: true } },
                },
              },
            },
          },
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.inventory.count({ where }),
    ]);

    return {
      items: rows.map((row) => {
        const onHand = Number(row.onHand);
        const reserved = Number(row.reserved);
        const available = onHand - reserved;
        return {
          ...row,
          onHand,
          reserved,
          available,
          lowStockThreshold: row.lowStockThreshold,
          lowStockAlertActive: row.lowStockAlertActive,
          stockStatus: available <= 0
            ? 'OUT_OF_STOCK'
            : available <= row.lowStockThreshold
              ? 'LOW_STOCK'
              : 'AVAILABLE',
          listing: {
            ...row.listing,
            regularPrice: Number(row.listing.regularPrice),
            salePrice: row.listing.salePrice === null ? null : Number(row.listing.salePrice),
          },
        };
      }),
      lowStockThreshold: LOW_STOCK_THRESHOLD,
      page,
      pageSize,
      total,
    };
  }

  async updateThreshold(userId: string, inventoryId: string, threshold: number) {
    const current = await this.ownedInventory(userId, inventoryId);
    const updated = await this.prisma.inventory.update({
      where: { id: inventoryId },
      data: {
        lowStockThreshold: threshold,
        lowStockAlertActive: current.available <= threshold,
      },
      select: { lowStockThreshold: true, lowStockAlertActive: true },
    });
    return { inventoryId, ...updated };
  }

  async adjust(userId: string, dto: AdjustStockDto) {
    if (!dto.reason.trim()) throw new BadRequestException('A reason is required.');
    if (dto.quantityDelta === 0) throw new BadRequestException('Quantity change cannot be zero.');
    if (dto.movement !== 'COUNT_CORRECTION' && dto.quantityDelta <= 0) {
      throw new BadRequestException('Purchases and returns must add a positive quantity.');
    }

    const delta = new Prisma.Decimal(dto.quantityDelta);
    const type = dto.movement === 'RETURN' ? 'RETURN' : 'ADJUSTMENT';
    return this.applyMovement(userId, dto.listingId, dto.branchId, delta, type, dto.reason, dto.operationId);
  }

  async writeOff(userId: string, dto: WriteOffStockDto) {
    if (!dto.reason.trim()) throw new BadRequestException('A reason is required.');
    return this.applyMovement(
      userId,
      dto.listingId,
      dto.branchId,
      new Prisma.Decimal(dto.quantity).negated(),
      'WRITE_OFF',
      dto.reason,
      dto.operationId,
    );
  }

  async movements(userId: string, inventoryId: string, query: StockMovementQueryDto) {
    const inventory = await this.ownedInventory(userId, inventoryId);
    if (query.from && query.to && query.to < query.from) {
      throw new BadRequestException('The end date must be on or after the start date.');
    }
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 50;
    const where: Prisma.StockMovementWhereInput = {
      inventoryId: inventory.id,
      ...(query.type ? { type: query.type } : {}),
      ...(query.from || query.to
        ? { createdAt: { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to.toISOString().endsWith('T00:00:00.000Z') ? new Date(query.to.getTime() + 86_399_999) : query.to } : {}) } }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          type: true,
          onHandDelta: true,
          reservedDelta: true,
          onHandAfter: true,
          reason: true,
          source: true,
          actorId: true,
          createdAt: true,
        },
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return {
      inventoryId: inventory.id,
      items: rows.map((row) => {
        const onHandAfter = Number(row.onHandAfter);
        const onHandDelta = Number(row.onHandDelta);
        return {
          ...row,
          onHandDelta,
          reservedDelta: Number(row.reservedDelta),
          onHandBefore: onHandAfter - onHandDelta,
          onHandAfter,
        };
      }),
      page,
      pageSize,
      total,
    };
  }

  async exportMovements(userId: string, inventoryId: string, query: StockMovementQueryDto) {
    const inventory = await this.ownedInventory(userId, inventoryId);
    if (query.from && query.to && query.to < query.from) {
      throw new BadRequestException('The end date must be on or after the start date.');
    }
    const where: Prisma.StockMovementWhereInput = {
      inventoryId: inventory.id,
      ...(query.type ? { type: query.type } : {}),
      ...(query.from || query.to
        ? { createdAt: { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to.toISOString().endsWith('T00:00:00.000Z') ? new Date(query.to.getTime() + 86_399_999) : query.to } : {}) } }
        : {}),
    };
    const rows = await this.prisma.stockMovement.findMany({
      where, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { type: true, onHandDelta: true, reservedDelta: true, onHandAfter: true, reason: true, source: true, actorId: true, createdAt: true },
    });
    const quote = (value: unknown) => {
      let cell = value === null || value === undefined ? '' : (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : JSON.stringify(value));
      if (['=', '+', '-', '@', '\t', '\r'].includes(cell[0] ?? '')) cell = "'" + cell;
      return '"' + cell.replace(/"/g, '""') + '"';
    };
    const header = ['created_at', 'movement_type', 'quantity_before', 'quantity_delta', 'quantity_after', 'reserved_delta', 'source', 'actor_id', 'reason'];
    const records = rows.map((row) => {
      const after = Number(row.onHandAfter);
      const delta = Number(row.onHandDelta);
      return [row.createdAt.toISOString(), row.type, after - delta, delta, after, Number(row.reservedDelta), row.source, row.actorId, row.reason].map(quote).join(',');
    });
    return { filename: 'stock-movements-' + inventory.id + '.csv', count: rows.length, csv: [header.map(quote).join(','), ...records].join('\r\n') + '\r\n' };
  }
  private async applyMovement(
    userId: string,
    listingId: string,
    branchId: string,
    delta: Prisma.Decimal,
    type: 'ADJUSTMENT' | 'WRITE_OFF' | 'RETURN',
    reason: string,
    operationId: string,
  ) {
    const listing = await this.prisma.listing.findFirst({
      where: { id: listingId, deletedAt: null, shop: { sellerId: userId } },
      select: { id: true, shopId: true },
    });
    if (!listing) throw new NotFoundException('Listing not found.');
    const branch = await this.prisma.shopBranch.findFirst({
      where: { id: branchId, shopId: listing.shopId },
      select: { id: true },
    });
    if (!branch) throw new BadRequestException('Choose a branch belonging to your shop.');

    const opKey = `seller:${userId}:${operationId}`;
    const previous = await this.prisma.stockMovement.findUnique({
      where: { opKey },
      include: { inventory: { select: { listingId: true, branchId: true } } },
    });
    if (previous) {
      if (
        previous.inventory.listingId !== listingId ||
        previous.inventory.branchId !== branchId ||
        previous.type !== type ||
        previous.onHandDelta.toString() !== delta.toString() ||
        previous.reason !== reason
      ) {
        throw new ConflictException('This operation ID was already used for a different stock change.');
      }
      const inventory = await this.ownedInventory(userId, previous.inventoryId);
      return { inventory, movementId: previous.id, replayed: true };
    }

    let movementId: string;
    let inventoryId: string;
    let replayed = false;
    let alertTriggered = false;
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`
          INSERT INTO "Inventory" ("id", "listingId", "branchId", "onHand", "reserved", "updatedAt")
          VALUES (${randomUUID()}::uuid, ${listingId}::uuid, ${branchId}::uuid, 0, 0, NOW())
          ON CONFLICT ("listingId", "branchId") DO NOTHING
        `;
        const locked = await tx.$queryRaw<Array<{ id: string; onHand: Prisma.Decimal; reserved: Prisma.Decimal }>>`
          SELECT "id", "onHand", "reserved"
          FROM "Inventory"
          WHERE "listingId" = ${listingId}::uuid AND "branchId" = ${branchId}::uuid
          FOR UPDATE
        `;
        const current = locked[0];
        if (!current) throw new NotFoundException('Inventory record could not be created.');
        const onHand = new Prisma.Decimal(current.onHand);
        const reserved = new Prisma.Decimal(current.reserved);
        const next = onHand.plus(delta);
        if (next.lessThan(reserved)) {
          throw new ConflictException({
            message: 'Stock cannot be reduced below reserved quantity.',
            onHand: onHand.toNumber(),
            reserved: reserved.toNumber(),
            available: onHand.minus(reserved).toNumber(),
          });
        }
        if (type === 'WRITE_OFF' && delta.abs().greaterThan(onHand.minus(reserved))) {
          throw new ConflictException({
            message: 'Write-off quantity exceeds available stock.',
            onHand: onHand.toNumber(),
            reserved: reserved.toNumber(),
            available: onHand.minus(reserved).toNumber(),
          });
        }
        const nextAvailable = next.minus(reserved);
        const wasAlerted = (await tx.inventory.findUniqueOrThrow({
          where: { id: current.id }, select: { lowStockThreshold: true, lowStockAlertActive: true },
        }));
        const isBelowThreshold = nextAvailable.lessThanOrEqualTo(wasAlerted.lowStockThreshold);
        const alertTriggered = isBelowThreshold && !wasAlerted.lowStockAlertActive;
        await tx.inventory.update({
          where: { id: current.id },
          data: {
            onHand: next,
            lowStockAlertActive: isBelowThreshold,
          },
        });
        const movement = await tx.stockMovement.create({
          data: {
            inventoryId: current.id,
            type,
            onHandDelta: delta,
            onHandAfter: next,
            reason,
            opKey,
            actorId: userId,
          },
          select: { id: true },
        });
        return { inventoryId: current.id, movementId: movement.id, alertTriggered };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      inventoryId = result.inventoryId;
      movementId = result.movementId;
      alertTriggered = result.alertTriggered;
    } catch (error: unknown) {
      const known = error as { code?: string };
      if (known?.code === 'P2002') {
        const replay = await this.prisma.stockMovement.findUnique({
          where: { opKey },
          include: { inventory: { select: { listingId: true, branchId: true } } },
        });
        if (
          replay &&
          replay.inventory.listingId === listingId &&
          replay.inventory.branchId === branchId &&
          replay.type === type &&
          replay.onHandDelta.toString() === delta.toString() &&
          replay.reason === reason
        ) {
          inventoryId = replay.inventoryId;
          movementId = replay.id;
          replayed = true;
        } else {
          throw new ConflictException('This stock operation conflicts with an existing movement.');
        }
      } else if (known?.code === 'P2034') {
        throw new ConflictException('Stock changed concurrently. Retry with the same operation ID.');
      } else {
        throw error;
      }
    }

    return {
      inventory: await this.ownedInventory(userId, inventoryId),
      movementId,
      replayed,
      alertTriggered,
    };
  }

  private async ownedInventory(userId: string, inventoryId: string) {
    const inventory = await this.prisma.inventory.findFirst({
      where: {
        id: inventoryId,
        listing: { deletedAt: null, shop: { sellerId: userId } },
      },
      select: {
        id: true,
        listingId: true,
        branchId: true,
        onHand: true,
        reserved: true,
        lowStockThreshold: true,
        lowStockAlertActive: true,
        updatedAt: true,
        branch: { select: { id: true, name: true, area: true, district: true } },
        listing: { select: { id: true, title: true, sku: true } },
      },
    });
    if (!inventory) throw new NotFoundException('Inventory not found.');
    const onHand = Number(inventory.onHand);
    const reserved = Number(inventory.reserved);
    return { ...inventory, onHand, reserved, available: onHand - reserved };
  }
}
