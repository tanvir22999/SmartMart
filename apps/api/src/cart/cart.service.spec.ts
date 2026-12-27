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
      variant: { product: { nameEn: 'Rice', nameBn: 'à¦šà¦¾à¦²', status: 'ACTIVE', category: { isActive: true, isRestricted: false } } },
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
    expect(cart.deliveryCharge).toBe(0);
    expect(cart.total).toBe(180);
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

  it('falls back to PICKUP when no active DeliveryZone matches the customer address', async () => {
    prisma.customerAddress = { findFirst: vi.fn().mockResolvedValue({ id: 'addr-1', district: 'Sylhet', area: 'UnknownArea' }) };
    prisma.branchDeliverySettings = {
      findMany: vi.fn().mockResolvedValue([{
        branchId: 'branch-1',
        methods: ['HOME_DELIVERY', 'PICKUP'],
        defaultFreeDeliveryThreshold: new Prisma.Decimal('500.00'),
        estimatedMinMinutes: 30,
        estimatedMaxMinutes: 60,
      }]),
    };
    prisma.deliveryZone = { findMany: vi.fn().mockResolvedValue([]) };
    prisma.inventoryDeliveryException = { findMany: vi.fn().mockResolvedValue([]) };
    prisma.cart.findUnique.mockResolvedValue({
      items: [{
        id: 'cart-item-1',
        quantity: new Prisma.Decimal(2),
        acceptedUnitPrice: new Prisma.Decimal(90),
        acceptedAvailable: new Prisma.Decimal(10),
        inventory: inventory(),
      }],
    });

    const cart = await service.getCart('customer-1', { addressId: 'addr-1' });

    expect(cart.groups[0].deliveryQuote.zoneMatched).toBe(false);
    expect(cart.groups[0].deliveryQuote.selectedMethod).toBe('PICKUP');
    expect(cart.groups[0].deliveryQuote.availableMethods).toEqual(['PICKUP']);
    expect(cart.deliveryCharge).toBe(0);
    expect(cart.total).toBe(180);
  });

  it('applies free delivery at the exact threshold boundary and excludes blocked inventory methods', async () => {
    prisma.customerAddress = { findFirst: vi.fn().mockResolvedValue({ id: 'addr-1', district: 'Sylhet', area: 'Zindabazar' }) };
    prisma.branchDeliverySettings = {
      findMany: vi.fn().mockResolvedValue([{
        branchId: 'branch-1',
        methods: ['HOME_DELIVERY', 'PICKUP'],
        defaultFreeDeliveryThreshold: new Prisma.Decimal('180.00'),
        estimatedMinMinutes: 20,
        estimatedMaxMinutes: 40,
      }]),
    };
    prisma.deliveryZone = {
      findMany: vi.fn().mockResolvedValue([{
        branchId: 'branch-1',
        method: 'HOME_DELIVERY',
        district: 'Sylhet',
        area: 'Zindabazar',
        deliveryFee: new Prisma.Decimal('60.00'),
        freeDeliveryThreshold: new Prisma.Decimal('180.00'),
        estimatedMinMinutes: 25,
        estimatedMaxMinutes: 45,
        isActive: true,
      }]),
    };
    prisma.inventoryDeliveryException = {
      findMany: vi.fn().mockResolvedValue([{ inventoryId: 'inventory-1', blockedMethods: ['COURIER'] }]),
    };
    prisma.cart.findUnique.mockResolvedValue({
      items: [{
        id: 'cart-item-1',
        quantity: new Prisma.Decimal(2),
        acceptedUnitPrice: new Prisma.Decimal(90),
        acceptedAvailable: new Prisma.Decimal(10),
        inventory: inventory(),
      }],
    });

    const cart = await service.getCart('customer-1', { addressId: 'addr-1' });

    expect(cart.groups[0].deliveryQuote.selectedMethod).toBe('HOME_DELIVERY');
    expect(cart.deliveryCharge).toBe(0);
    expect(cart.total).toBe(180);
  });

  it('aggregates delivery charges across multiple shop/branch groups on the server', async () => {
    prisma.customerAddress = { findFirst: vi.fn().mockResolvedValue({ id: 'addr-1', district: 'Sylhet', area: 'Zindabazar' }) };
    prisma.branchDeliverySettings = {
      findMany: vi.fn().mockResolvedValue([
        { branchId: 'branch-1', methods: ['HOME_DELIVERY'], defaultFreeDeliveryThreshold: null, estimatedMinMinutes: 20, estimatedMaxMinutes: 40 },
        { branchId: 'branch-2', methods: ['LOCAL_DELIVERY'], defaultFreeDeliveryThreshold: null, estimatedMinMinutes: 30, estimatedMaxMinutes: 50 },
      ]),
    };
    prisma.deliveryZone = {
      findMany: vi.fn().mockResolvedValue([
        { branchId: 'branch-1', method: 'HOME_DELIVERY', district: 'Sylhet', area: 'Zindabazar', deliveryFee: new Prisma.Decimal('50.00'), freeDeliveryThreshold: null, estimatedMinMinutes: 20, estimatedMaxMinutes: 40, isActive: true },
        { branchId: 'branch-2', method: 'LOCAL_DELIVERY', district: 'Sylhet', area: 'Zindabazar', deliveryFee: new Prisma.Decimal('70.00'), freeDeliveryThreshold: null, estimatedMinMinutes: 30, estimatedMaxMinutes: 50, isActive: true },
      ]),
    };
    prisma.inventoryDeliveryException = { findMany: vi.fn().mockResolvedValue([]) };
    prisma.cart.findUnique.mockResolvedValue({
      items: [
        {
          id: 'cart-item-1',
          quantity: new Prisma.Decimal(1),
          acceptedUnitPrice: new Prisma.Decimal(90),
          acceptedAvailable: new Prisma.Decimal(10),
          inventory: inventory(),
        },
        {
          id: 'cart-item-2',
          quantity: new Prisma.Decimal(1),
          acceptedUnitPrice: new Prisma.Decimal(120),
          acceptedAvailable: new Prisma.Decimal(10),
          inventory: inventory({
            id: 'inventory-2',
            branch: { id: 'branch-2', shopId: 'shop-2', name: 'Sub', area: 'Zindabazar', district: 'Sylhet', status: 'ACTIVE', deliveryAvailable: true },
            listing: {
              ...inventory().listing,
              id: 'listing-2',
              shopId: 'shop-2',
              regularPrice: new Prisma.Decimal('120.00'),
              salePrice: null,
              shop: { id: 'shop-2', name: 'Fresh Mart', status: 'ACTIVE', seller: { status: 'APPROVED' } },
            },
          }),
        },
      ],
    });

    const cart = await service.getCart('customer-1', { addressId: 'addr-1' });

    expect(cart.groups).toHaveLength(2);
    expect(cart.subtotal).toBe(210);
    expect(cart.deliveryCharge).toBe(120);
    expect(cart.total).toBe(330);
  });

  describe('delivery quote availability stays server-decided (FR-CUS-014)', () => {
    const address = { id: 'addr-1', district: 'Sylhet', area: 'Zindabazar' };
    const zone = (method: string) => ({
      branchId: 'branch-1', method, district: 'Sylhet', area: 'Zindabazar', deliveryFee: new Prisma.Decimal('60.00'),
      freeDeliveryThreshold: null, estimatedMinMinutes: 25, estimatedMaxMinutes: 45, isActive: true,
    });
    const arrange = (opts: { methods: string[]; zones: unknown[]; blocked?: string[]; branchDelivery?: boolean; address?: unknown }) => {
      prisma.customerAddress = { findFirst: vi.fn().mockResolvedValue(opts.address === undefined ? address : opts.address) };
      prisma.branchDeliverySettings = {
        findMany: vi.fn().mockResolvedValue([{ branchId: 'branch-1', methods: opts.methods, defaultFreeDeliveryThreshold: null, estimatedMinMinutes: 20, estimatedMaxMinutes: 40 }]),
      };
      prisma.deliveryZone = { findMany: vi.fn().mockResolvedValue(opts.zones) };
      prisma.inventoryDeliveryException = {
        findMany: vi.fn().mockResolvedValue(opts.blocked ? [{ inventoryId: 'inventory-1', blockedMethods: opts.blocked }] : []),
      };
      const row = inventory(opts.branchDelivery === false
        ? { branch: { id: 'branch-1', shopId: 'shop-1', name: 'Main', area: 'Zindabazar', district: 'Sylhet', status: 'ACTIVE', deliveryAvailable: false } }
        : {});
      prisma.cart.findUnique.mockResolvedValue({
        items: [{ id: 'cart-item-1', inventoryId: row.id, quantity: new Prisma.Decimal(2), acceptedUnitPrice: new Prisma.Decimal(90), acceptedAvailable: new Prisma.Decimal(10), inventory: row }],
      });
    };

    it('returns null (not zero) charge and total when no method can be priced, at group and cart level', async () => {
      arrange({ methods: ['HOME_DELIVERY'], zones: [] });
      const cart = await service.getCart('customer-1', { addressId: 'addr-1' });
      expect(cart.groups[0].deliveryQuote).toMatchObject({ selectedMethod: null, availableMethods: [], zoneMatched: false, deliveryCharge: null, total: null });
      expect(cart.groups[0].deliveryAvailable).toBe(false);
      expect(cart.deliveryCharge).toBeNull();
      expect(cart.total).toBeNull();
      expect(cart.subtotal).toBe(180);
    });

    it('returns no address and a null charge when the customer has no saved address and pickup is not offered', async () => {
      arrange({ methods: ['HOME_DELIVERY'], zones: [zone('HOME_DELIVERY')], address: null });
      const cart = await service.getCart('customer-1');
      expect(cart.groups[0].deliveryQuote).toMatchObject({ addressId: null, zoneMatched: false, deliveryCharge: null, total: null });
      expect(cart.deliveryCharge).toBeNull();
    });

    it('enforces inventory delivery exceptions: a blocked method is not offered even when the zone matches', async () => {
      arrange({ methods: ['HOME_DELIVERY', 'PICKUP'], zones: [zone('HOME_DELIVERY')], blocked: ['HOME_DELIVERY'] });
      const quote = (await service.getCart('customer-1', { addressId: 'addr-1' })).groups[0].deliveryQuote;
      expect(quote.availableMethods).toEqual(['PICKUP']);
      expect(quote.selectedMethod).toBe('PICKUP');
    });

    it('enforces branch delivery settings: a branch with delivery switched off falls back to pickup only', async () => {
      arrange({ methods: ['HOME_DELIVERY', 'PICKUP'], zones: [zone('HOME_DELIVERY')], branchDelivery: false });
      const quote = (await service.getCart('customer-1', { addressId: 'addr-1' })).groups[0].deliveryQuote;
      expect(quote.availableMethods).toEqual(['PICKUP']);
      expect(quote.deliveryCharge).toBe(0);
    });

    it("looks up the address only among the signed-in customer's own non-deleted addresses", async () => {
      arrange({ methods: ['HOME_DELIVERY'], zones: [zone('HOME_DELIVERY')] });
      await service.getCart('customer-1', { addressId: 'addr-1' });
      expect(prisma.customerAddress.findFirst).toHaveBeenCalledWith({ where: { id: 'addr-1', userId: 'customer-1', deletedAt: null } });
    });
  });
});
