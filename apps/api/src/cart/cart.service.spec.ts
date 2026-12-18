import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { CartService } from './cart.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

function inventory(over: Record<string, unknown> = {}) {
  return {
    id: 'inventory-1',
    onHand: new Prisma.Decimal(12),
    reserved: new Prisma.Decimal(2),
    branch: {
      id: 'branch-1',
      shopId: 'shop-1',
      name: 'Main',
      area: 'Zindabazar',
      district: 'Sylhet',
      status: 'ACTIVE',
      deliveryAvailable: true,
    },
    listing: {
      id: 'listing-1',
      shopId: 'shop-1',
      status: 'ACTIVE',
      deletedAt: null,
      title: 'Miniket Rice',
      media: [],
      regularPrice: new Prisma.Decimal('100.00'),
      salePrice: new Prisma.Decimal('90.00'),
      saleStarts: null,
      saleEnds: null,
      shop: { id: 'shop-1', name: 'Daily Needs', status: 'ACTIVE', seller: { status: 'APPROVED' } },
      variant: { product: { nameEn: 'Rice', nameBn: 'চাল', status: 'ACTIVE', category: { isActive: true, isRestricted: false } } },
    },
    ...over,
  };
}

describe('CartService (FR-CUS-033)', () => {
  let service: CartService;
  let prisma: any;
  let tx: any;

  beforeEach(() => {
    tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'customer-1' }]),
      inventory: { findUnique: vi.fn().mockResolvedValue(inventory()) },
      cart: { upsert: vi.fn().mockResolvedValue({ id: 'cart-1' }) },
      cartItem: {
        findUnique: vi.fn().mockResolvedValue(null),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'cart-item-1' }),
        update: vi.fn().mockResolvedValue({ id: 'cart-item-1' }),
      },
    };
    prisma = {
      $transaction: vi.fn(async (callback: (client: unknown) => unknown) => callback(tx)),
      cart: { findUnique: vi.fn().mockResolvedValue(null) },
      cartItem: {
        findFirst: vi.fn().mockResolvedValue(null),
        delete: vi.fn(),
      },
    };
    service = new CartService(prisma as PrismaService);
  });

  it('creates the customer cart and snapshots the current server price and available stock', async () => {
    await service.addItem('customer-1', {
      listingId: 'listing-1',
      branchId: 'branch-1',
      quantity: 2,
      expectedUnitPrice: 95,
    });

    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(tx.inventory.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { listingId_branchId: { listingId: 'listing-1', branchId: 'branch-1' } },
    }));
    expect(tx.cart.upsert).toHaveBeenCalledWith({
      where: { customerId: 'customer-1' },
      create: { customerId: 'customer-1' },
      update: {},
    });
    expect(tx.cartItem.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        cartId: 'cart-1',
        inventoryId: 'inventory-1',
        quantity: new Prisma.Decimal(2),
        acceptedUnitPrice: new Prisma.Decimal(95),
        acceptedAvailable: new Prisma.Decimal(10),
      }),
    });
  });

  it('rejects quantities above live availability and does not reserve stock', async () => {
    await expect(service.addItem('customer-1', {
      listingId: 'listing-1',
      branchId: 'branch-1',
      quantity: 11,
    })).rejects.toBeInstanceOf(ConflictException);

    expect(tx.cart.upsert).not.toHaveBeenCalled();
    expect(tx.cartItem.create).not.toHaveBeenCalled();
    expect(tx.inventory).not.toHaveProperty('update');
  });

  it('requires review when a saved cart price or stock differs from the live value', async () => {
    prisma.cart.findUnique.mockResolvedValue({
      items: [{
        id: 'cart-item-1',
        quantity: new Prisma.Decimal(2),
        acceptedUnitPrice: new Prisma.Decimal(100),
        acceptedAvailable: new Prisma.Decimal(8),
        inventory: inventory(),
      }],
    });

    const cart = await service.getCart('customer-1');

    expect(cart.itemCount).toBe(1);
    expect(cart.groups[0].shop.name).toBe('Daily Needs');
    expect(cart.groups[0].items[0]).toMatchObject({
      priceChanged: true,
      stockChanged: true,
      requiresAcknowledgement: true,
      eligibleForCheckout: false,
      unitPrice: 90,
      lineSubtotal: 180,
    });
    expect(cart.deliveryCharge).toBeNull();
    expect(cart.total).toBeNull();
  });

  it('acknowledges the latest server price and available stock when the customer confirms', async () => {
    tx.cartItem.findFirst.mockResolvedValue({
      id: 'cart-item-1',
      cart: { customerId: 'customer-1' },
      inventory: inventory(),
    });

    await service.updateItem('customer-1', 'cart-item-1', {
      quantity: 2,
      acknowledgeChanges: true,
    });

    expect(tx.cartItem.update).toHaveBeenCalledWith({
      where: { id: 'cart-item-1' },
      data: {
        quantity: new Prisma.Decimal(2),
        acceptedUnitPrice: new Prisma.Decimal(90),
        acceptedAvailable: new Prisma.Decimal(10),
      },
    });
  });

  it('does not remove a cart item owned by another customer', async () => {
    prisma.cartItem.findFirst.mockResolvedValue(null);

    await expect(service.removeItem('customer-1', 'foreign-item')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.cartItem.delete).not.toHaveBeenCalled();
  });
});
