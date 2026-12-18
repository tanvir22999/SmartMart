import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getUsers() {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        status: true,
        language: true,
        createdAt: true,
        roles: {
          select: {
            role: true,
          },
        },
      },
    });

    return {
      count: users.length,
      users,
    };
  }
  async getDashboard(period: { from?: string; to?: string }) {
    const now = new Date();
    const defaultFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const parseBound = (value: string | undefined, upper: boolean) => {
      if (!value) return undefined;
      // Date-only filters represent Bangladesh calendar days, then persist as UTC instants.
      const timestamp = value.length === 10
        ? `${value}T${upper ? '23:59:59.999' : '00:00:00.000'}+06:00`
        : value;
      const date = new Date(timestamp);
      if (!Number.isFinite(date.getTime())) throw new BadRequestException('Choose a valid reporting period.');
      return date;
    };
    const from = parseBound(period.from, false) ?? defaultFrom;
    const to = parseBound(period.to, true) ?? now;
    if (from > to) {
      throw new BadRequestException('The reporting start must not be after its end.');
    }
    const range = { gte: from, lte: to };
    const activeSince = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      customers,
      sellers,
      verifiedSellers,
      products,
      availableProducts,
      allApprovedSellers,
    ] = await Promise.all([
      this.prisma.user.count({
        where: { roles: { some: { role: 'CUSTOMER' } }, createdAt: range },
      }),
      this.prisma.sellerProfile.count({ where: { createdAt: range } }),
      this.prisma.sellerProfile.count({ where: { createdAt: range, status: 'APPROVED' } }),
      this.prisma.product.count({ where: { createdAt: range } }),
      this.prisma.listing.count({
        where: { createdAt: range, status: 'ACTIVE', deletedAt: null },
      }),
      this.prisma.sellerProfile.findMany({
        where: { status: 'APPROVED' },
        select: { userId: true },
      }),
    ]);

    const approvedIds = allApprovedSellers.map((seller) => seller.userId);
    const [recentBusinessSessions, recentStockMovements] = approvedIds.length
      ? await Promise.all([
          this.prisma.userSession.findMany({
            where: {
              userId: { in: approvedIds },
              OR: [
                { lastUsedAt: { gte: activeSince } },
                { lastUsedAt: null, createdAt: { gte: activeSince } },
              ],
            },
            select: { userId: true },
            distinct: ['userId'],
          }),
          this.prisma.stockMovement.findMany({
            where: {
              actorId: { in: approvedIds },
              createdAt: { gte: activeSince },
            },
            select: { actorId: true },
            distinct: ['actorId'],
          }),
        ])
      : [[], []];

    const activeIds = new Set([
      ...recentBusinessSessions.map((session) => session.userId),
      ...recentStockMovements.map((movement) => movement.actorId),
    ]);
    const activeSellers = activeIds.size;
    const verifiedAllTime = allApprovedSellers.length;

    return {
      period: { from: from.toISOString(), to: to.toISOString() },
      customers: { total: customers },
      sellers: {
        total: sellers,
        verified: verifiedSellers,
        activeLast30Days: activeSellers,
        inactive: Math.max(0, verifiedAllTime - activeSellers),
        premium: null,
      },
      products: { total: products, available: availableProducts },
      orders: null,
      revenue: null,
      paymentTransactions: null,
      reportedProducts: null,
      complaints: null,
      unavailableMetrics: [
        'premiumSellers',
        'orders',
        'completedOrders',
        'cancelledOrders',
        'platformRevenue',
        'subscriptionRevenue',
        'paymentTransactions',
        'reportedProducts',
        'complaints',
      ],
    };
  }
}
