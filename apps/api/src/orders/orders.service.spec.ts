import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { OrdersService } from './orders.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { InventoryReservationService } from '../seller/reservation.service.js';

describe('OrdersService (FR-CUS-034 / FR-CUS-006)', () => {
  let service: OrdersService;
  let prisma: any;
  let tx: any;
  let reservations: any;

  const quoteFingerprint = 'a'.repeat(64);
  const idempotencyKey = '00000000-0000-4000-8000-000000000001';
  const requestHash = createHash('sha256').update(JSON.stringify({
    addressId: null, deliveries: [], confirmGrandTotal: '10.00', quoteFingerprint,
  })).digest('hex');

  beforeEach(() => {
    tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'customer-1' }]),
      user: { findUnique: vi.fn().mockResolvedValue({ phoneVerifiedAt: new Date() }) },
      customerOrder: { findUnique: vi.fn().mockResolvedValue(null) },
      cart: { findUnique: vi.fn().mockResolvedValue({ id: 'cart-1', items: [] }) },
    };
    prisma = {
      $transaction: vi.fn(async (input: unknown) => Array.isArray(input)
        ? Promise.all(input)
        : (input as (client: unknown) => unknown)(tx)),
      customerOrder: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };
    reservations = { reserveInTransaction: vi.fn() };
    service = new OrdersService(prisma as PrismaService, reservations as InventoryReservationService);
  });

  it('requires a verified customer phone before checkout', async () => {
    tx.user.findUnique.mockResolvedValue({ phoneVerifiedAt: null });
    await expect(service.checkout('customer-1', {
      idempotencyKey, deliveries: [],
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.cart.findUnique).not.toHaveBeenCalled();
  });

  it('replays the original order for the same idempotency payload', async () => {
    const existing = { id: 'order-1', customerId: 'customer-1', requestHash, sellerOrders: [] };
    tx.customerOrder.findUnique.mockResolvedValue(existing);
    const result = await service.checkout('customer-1', {
      idempotencyKey, deliveries: [], confirmGrandTotal: '10.00', quoteFingerprint,
    });
    expect(result).toEqual({ order: { id: 'order-1', sellerOrders: [] }, replayed: true });
    expect(tx.cart.findUnique).not.toHaveBeenCalled();
  });

  it('rejects reuse of an idempotency key with a different payload', async () => {
    tx.customerOrder.findUnique.mockResolvedValue({
      id: 'order-1', customerId: 'customer-1', requestHash: 'different-hash', sellerOrders: [],
    });
    await expect(service.checkout('customer-1', {
      idempotencyKey, deliveries: [], confirmGrandTotal: '10.00', quoteFingerprint,
    })).rejects.toBeInstanceOf(ConflictException);
    expect(tx.cart.findUnique).not.toHaveBeenCalled();
  });

  it('rejects checkout when the persistent cart is empty', async () => {
    await expect(service.checkout('customer-1', {
      idempotencyKey: '00000000-0000-4000-8000-000000000002',
      deliveries: [],
    })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns only the signed-in customer order history with bounded pagination', async () => {
    await service.listOrders('customer-1', 0, 500);
    expect(prisma.customerOrder.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { customerId: 'customer-1' }, skip: 0, take: 50,
    }));
    expect(prisma.customerOrder.count).toHaveBeenCalledWith({ where: { customerId: 'customer-1' } });
  });

  it('filters order history by status and date', async () => {
    await service.listOrders('customer-1', 1, 20, {
      status: 'PLACED', from: '2026-01-01T00:00:00.000Z', to: '2026-12-31T23:59:59.999Z',
    });
    expect(prisma.customerOrder.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        customerId: 'customer-1', status: 'PLACED',
        createdAt: { gte: new Date('2026-01-01T00:00:00.000Z'), lte: new Date('2026-12-31T23:59:59.999Z') },
      }),
    }));
  });

  it('does not reveal another customer order', async () => {
    await expect(service.getOrder('customer-1', 'order-foreign')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.customerOrder.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'order-foreign', customerId: 'customer-1' },
    }));
  });
});
