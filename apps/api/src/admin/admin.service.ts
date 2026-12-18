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
    const from = period.from ? new Date(period.from) : defaultFrom;
    const to = period.to ? new Date(period.to) : now;
    if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from > to) {
      throw new BadRequestException('Choose a valid reporting period where the start is not after the end.');
    }
    const range = { gte: from, lte: to };
    const activeSince = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      customers,
      sellers,
      verifiedSellers,
      products,
      availableProducts,
      recentBusinessSessions,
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
      this.prisma.userSession.findMany({
        where: {
          createdAt: { gte: activeSince },
          user: { roles: { some: { role: 'BUSINESS' } } },
        },
        select: { userId: true },
        distinct: ['userId'],
      }),
    ]);

    const activeSellers = await this.prisma.sellerProfile.count({
      where: {
        status: 'APPROVED',
        userId: { in: recentBusinessSessions.map((session) => session.userId) },
      },
    });

    return {
      period: { from: from.toISOString(), to: to.toISOString() },
      customers: { total: customers },
      sellers: {
        total: sellers,
        verified: verifiedSellers,
        activeLast30Days: activeSellers,
        inactive: Math.max(0, verifiedSellers - activeSellers),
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
