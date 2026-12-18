import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrdersService } from './orders.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('OrdersService (FR-CUS-034)', () => {
  let service: OrdersService;
  let prisma: any;
  let tx: any;

  beforeEach(() => {
    tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'customer-1' }]),
      customerOrder: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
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
    service = new OrdersService(prisma as PrismaService);
  });

  it('replays a previously created order for the same customer idempotency key', async () => {
    const existing = { id: 'order-1', sellerOrders: [] };
    tx.customerOrder.findUnique.mockResolvedValue(existing);

    const result = await service.checkout('customer-1', {
      idempotencyKey: '00000000-0000-4000-8000-000000000001',
      deliveries: [],
    });

    expect(result).toEqual({ order: existing, replayed: true });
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
      where: { customerId: 'customer-1' },
      skip: 0,
      take: 50,
    }));
    expect(prisma.customerOrder.count).toHaveBeenCalledWith({ where: { customerId: 'customer-1' } });
  });

  it('does not reveal another customer order', async () => {
    await expect(service.getOrder('customer-1', 'order-foreign')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.customerOrder.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'order-foreign', customerId: 'customer-1' },
    }));
  });
});
