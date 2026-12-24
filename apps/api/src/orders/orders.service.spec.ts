import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { OrdersService } from './orders.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CartService } from '../cart/cart.service.js';

describe('OrdersService (FR-CUS-034)', () => {
  let service: OrdersService;
  let prisma: any;
  let tx: any;
  let cart: any;

  const baseAddress = {
    id: 'addr-1',
    userId: 'customer-1',
    recipient: 'Tanvir',
    phone: '01700000000',
    district: 'Sylhet',
    area: 'Zindabazar',
    line: 'House 12',
    deletedAt: null,
  };

  const baseCartQuote = {
    itemCount: 1,
    subtotal: 180,
    deliveryCharge: 60,
    total: 240,
    groups: [{
      shopId: 'shop-1',
      shopName: 'Daily Needs',
      branchId: 'branch-1',
      branchName: 'Main',
      subtotal: 180,
      deliveryCharge: 60,
      total: 240,
      deliveryQuote: {
        selectedMethod: 'HOME_DELIVERY',
        estimatedMinMinutes: 30,
        estimatedMaxMinutes: 60,
      },
      items: [{
        id: 'ci-1',
        inventoryId: 'inv-1',
        listingId: 'list-1',
        title: 'Miniket Rice',
        currentUnitPrice: 90,
        quantity: 2,
        lineSubtotal: 180,
        eligibleForCheckout: true,
      }],
    }],
  };

  beforeEach(() => {
    tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'customer-1' }]),
      $executeRaw: vi.fn().mockResolvedValue(1),
      order: { create: vi.fn().mockResolvedValue({ id: 'order-1', subOrders: [] }) },
      cartItem: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
    };
    prisma = {
      order: { findUnique: vi.fn().mockResolvedValue(null) },
      customerAddress: { findFirst: vi.fn().mockResolvedValue(baseAddress) },
      $transaction: vi.fn(async (cb: (client: unknown) => unknown) => cb(tx)),
    };
    cart = { getCart: vi.fn().mockResolvedValue(baseCartQuote) };
    service = new OrdersService(prisma as PrismaService, cart as CartService);
  });

  it('returns existing order for a duplicate idempotencyKey', async () => {
    prisma.order.findUnique.mockResolvedValue({ id: 'order-existing', subOrders: [] });
    const res = await service.checkout('customer-1', { addressId: 'addr-1', idempotencyKey: 'idem-123456' });
    expect(res.id).toBe('order-existing');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when address is missing', async () => {
    prisma.customerAddress.findFirst.mockResolvedValue(null);
    await expect(
      service.checkout('customer-1', { addressId: 'addr-x', idempotencyKey: 'idem-123456' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('throws BadRequestException when cart is empty', async () => {
    cart.getCart.mockResolvedValue({ groups: [], itemCount: 0, subtotal: 0, deliveryCharge: null, total: null });
    await expect(
      service.checkout('customer-1', { addressId: 'addr-1', idempotencyKey: 'idem-123456' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws ConflictException when atomic stock reservation fails', async () => {
    tx.$executeRaw.mockResolvedValue(0);
    await expect(
      service.checkout('customer-1', { addressId: 'addr-1', idempotencyKey: 'idem-123456' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('creates COD order with snapshots, reserves stock atomically, and clears cart items', async () => {
    const res = await service.checkout('customer-1', { addressId: 'addr-1', idempotencyKey: 'idem-123456' });
    expect(res.id).toBe('order-1');
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(tx.order.create).toHaveBeenCalled();
    expect(tx.cartItem.deleteMany).toHaveBeenCalledWith({ where: { cart: { customerId: 'customer-1' } } });
  });
});
