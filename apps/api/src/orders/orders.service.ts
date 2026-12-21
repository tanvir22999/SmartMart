import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PaymentMethod, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CartService } from '../cart/cart.service.js';
import { CheckoutDto } from './dto/checkout.dto.js';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cart: CartService,
  ) {}

  async listOrders(customerId: string) {
    return this.prisma.order.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      include: {
        subOrders: {
          orderBy: { createdAt: 'asc' },
          include: { items: true },
        },
      },
    });
  }

  async getOrder(customerId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId },
      include: {
        subOrders: {
          orderBy: { createdAt: 'asc' },
          include: { items: true },
        },
      },
    });
    if (!order) {
      throw new NotFoundException('Order not found.');
    }
    return order;
  }

  async checkout(customerId: string, dto: CheckoutDto) {
    const existing = await this.prisma.order.findUnique({
      where: {
        customerId_idempotencyKey: {
          customerId,
          idempotencyKey: dto.idempotencyKey,
        },
      },
      include: { subOrders: { include: { items: true } } },
    });
    if (existing) {
      return existing;
    }

    const address = await this.prisma.customerAddress.findFirst({
      where: { id: dto.addressId, userId: customerId, deletedAt: null },
    });
    if (!address) {
      throw new NotFoundException('Delivery address not found.');
    }

    const quote = await this.cart.getCart(customerId, { addressId: address.id });
    if (!quote.groups.length || quote.itemCount === 0) {
      throw new BadRequestException('Cart is empty.');
    }

    for (const group of quote.groups) {
      if (!group.deliveryQuote.selectedMethod || group.deliveryCharge === null) {
        throw new ConflictException(`Delivery is not available for branch ${group.branchName}.`);
      }
      for (const item of group.items as Array<Record<string, any>>) {
        if (!item.eligibleForCheckout) {
          throw new ConflictException(`Cart item "${item.title}" requires review before checkout.`);
        }
      }
    }

    if (quote.deliveryCharge === null || quote.total === null) {
      throw new ConflictException('Unable to calculate server delivery charge.');
    }

    const paymentMethod = dto.paymentMethod ?? PaymentMethod.COD;

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${customerId}::uuid FOR UPDATE`;

      const reservationItems = quote.groups
        .flatMap((group) => group.items as Array<Record<string, any>>)
        .sort((a, b) => String(a.inventoryId).localeCompare(String(b.inventoryId)));

      for (const item of reservationItems) {
        const qty = new Prisma.Decimal(item.quantity);
        const updated = await tx.$executeRaw`
          UPDATE "Inventory"
          SET "reserved" = "reserved" + ${qty}
          WHERE "id" = ${item.inventoryId}::uuid
            AND ("onHand" - "reserved") >= ${qty}
        `;
        if (updated !== 1) {
          throw new ConflictException(`Insufficient stock for "${item.title}".`);
        }
      }

      const order = await tx.order.create({
        data: {
          customerId,
          idempotencyKey: dto.idempotencyKey,
          paymentMethod,
          subtotal: new Prisma.Decimal(quote.subtotal),
          deliveryCharge: new Prisma.Decimal(quote.deliveryCharge!),
          total: new Prisma.Decimal(quote.total!),
          addressId: address.id,
          recipientName: address.recipient,
          recipientPhone: address.phone,
          deliveryDistrict: address.district,
          deliveryArea: address.area,
          deliveryLine: address.line,
          subOrders: {
            create: quote.groups.map((group) => ({
              shopId: group.shopId,
              branchId: group.branchId,
              deliveryMethod: group.deliveryQuote.selectedMethod!,
              subtotal: new Prisma.Decimal(group.subtotal),
              deliveryCharge: new Prisma.Decimal(group.deliveryCharge!),
              total: new Prisma.Decimal(group.total!),
              estimatedMinMinutes: group.deliveryQuote.estimatedMinMinutes,
              estimatedMaxMinutes: group.deliveryQuote.estimatedMaxMinutes,
              items: {
                create: (group.items as Array<Record<string, any>>).map((item) => ({
                  inventoryId: item.inventoryId,
                  listingId: item.listingId,
                  title: item.title,
                  unitPrice: new Prisma.Decimal(item.currentUnitPrice),
                  quantity: new Prisma.Decimal(item.quantity),
                  lineSubtotal: new Prisma.Decimal(item.lineSubtotal),
                })),
              },
            })),
          },
        },
        include: { subOrders: { include: { items: true } } },
      });

      await tx.cartItem.deleteMany({
        where: { cart: { customerId } },
      });

      return order;
    });
  }
}

