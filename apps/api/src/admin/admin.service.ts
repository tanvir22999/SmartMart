import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { EmailOtpService } from '../auth/email-otp.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly emailOtp?: EmailOtpService,
  ) {}

  async getUsers(query: {
    q?: string;
    role?: 'CUSTOMER' | 'BUSINESS' | 'ADMIN';
    status?: 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
    page?: number;
    pageSize?: number;
  } = {}) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const search = query.q?.trim();
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.role ? { roles: { some: { role: query.role } } } : {}),
      ...(search ? {
        OR: [
          { name: { contains: search, mode: 'insensitive' as const } },
          { email: { contains: search, mode: 'insensitive' as const } },
          { phone: { contains: search, mode: 'insensitive' as const } },
        ],
      } : {}),
    };
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true, name: true, email: true, phone: true, status: true,
          language: true, createdAt: true,
          roles: { select: { role: true } },
          sellerProfile: { select: { businessName: true, status: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      items: users.map((user) => ({
        ...user,
        email: this.maskCustomerEmail(user.email),
        phone: this.maskCustomerPhone(user.phone),
      })),
      total, page, pageSize, pageCount: Math.ceil(total / pageSize),
    };
  }

  async changeUserStatus(
    actorId: string,
    targetId: string,
    status: 'ACTIVE' | 'SUSPENDED',
    reason: string,
    ipAddress?: string,
  ) {
    const normalizedReason = reason.trim();
    if (normalizedReason.length < 5 || normalizedReason.length > 500) {
      throw new BadRequestException('Provide a reason between 5 and 500 characters.');
    }
    if (actorId === targetId && status === 'SUSPENDED') {
      throw new BadRequestException('Administrators cannot suspend their own account.');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: targetId },
        select: { id: true, name: true, email: true, status: true, roles: { select: { role: true } }, sellerProfile: { select: { status: true } } },
      });
      if (!target) throw new BadRequestException('User not found.');
      if (target.roles.some((entry) => entry.role === 'ADMIN')) {
        throw new BadRequestException('Administrator accounts cannot be suspended through user management.');
      }
      if (status === 'SUSPENDED' && target.status === 'SUSPENDED') {
        return { userId: targetId, status, replayed: true, email: null as string | null, name: null as string | null, reason: normalizedReason };
      }
      if (status === 'ACTIVE' && target.status !== 'SUSPENDED') {
        throw new BadRequestException('Only suspended accounts can be reactivated.');
      }
      if (status === 'SUSPENDED' && target.status !== 'ACTIVE') {
        throw new BadRequestException('Only active accounts can be suspended.');
      }

      const now = new Date();
      await tx.user.update({ where: { id: targetId }, data: { status } });
      const isSeller = target.roles.some((entry) => entry.role === 'BUSINESS');
      let resultingSellerStatus = target.sellerProfile?.status ?? null;
      if (isSeller && status === 'SUSPENDED' && resultingSellerStatus === 'APPROVED') {
        await tx.sellerProfile.update({ where: { userId: targetId }, data: { status: 'SUSPENDED' } });
        resultingSellerStatus = 'SUSPENDED';
      }
      if (isSeller && status === 'ACTIVE' && resultingSellerStatus === 'SUSPENDED') {
        await tx.sellerProfile.update({ where: { userId: targetId }, data: { status: 'APPROVED' } });
        resultingSellerStatus = 'APPROVED';
      }
      if (status === 'SUSPENDED') {
        await tx.userSession.updateMany({
          where: { userId: targetId, revokedAt: null },
          data: { revokedAt: now },
        });
      }
      await tx.auditLog.create({
        data: {
          actorId,
          action: status === 'SUSPENDED' ? 'ADMIN_USER_SUSPEND' : 'ADMIN_USER_REACTIVATE',
          entityType: 'User',
          entityId: targetId,
          ipAddress,
          before: { status: target.status, sellerStatus: target.sellerProfile?.status ?? null },
          after: { status, reason: normalizedReason, sellerStatus: resultingSellerStatus },
        },
      });
      return { userId: targetId, status, replayed: false, email: target.email, name: target.name, reason: normalizedReason };
    });

    if (result.replayed) return { userId: targetId, status, replayed: true, notification: 'NOT_REQUIRED' as const };
    const notified = result.email && this.emailOtp
      ? await this.emailOtp.sendAccountStatusNotice({ to: result.email, name: result.name ?? undefined, status, reason: result.reason })
      : false;
    return { userId: targetId, status, replayed: false, notification: notified ? 'SENT' as const : 'NOT_SENT' as const };
  }



  private maskCustomerEmail(value: string | null) {
    if (!value) return null;
    const [local = '', domain = ''] = value.split('@');
    return `${local.slice(0, 1) || '*'}***@${domain}`;
  }

  private maskCustomerPhone(value: string | null) {
    if (!value) return null;
    return `${'*'.repeat(Math.max(0, value.length - 4))}${value.slice(-4)}`;
  }

  async getCustomerDetail(actorId: string, customerId: string, ipAddress?: string) {
    const customer = await this.prisma.user.findFirst({
      where: { id: customerId, roles: { some: { role: 'CUSTOMER' } } },
      select: {
        id: true, name: true, email: true, phone: true, status: true,
        language: true, emailVerifiedAt: true, phoneVerifiedAt: true,
        createdAt: true, updatedAt: true,
        customerProfile: { select: { createdAt: true, updatedAt: true } },
      },
    });
    if (!customer) throw new NotFoundException('Customer account not found.');

    await this.prisma.auditLog.create({
      data: {
        actorId, action: 'ADMIN_CUSTOMER_VIEW', entityType: 'User',
        entityId: customer.id, ipAddress,
        after: { status: customer.status },
      },
    });

    const [sessionCount, activeSessionCount, latestSession] = await Promise.all([
      this.prisma.userSession.count({ where: { userId: customer.id } }),
      this.prisma.userSession.count({
        where: { userId: customer.id, revokedAt: null, expiresAt: { gt: new Date() } },
      }),
      this.prisma.userSession.findFirst({
        where: { userId: customer.id },
        orderBy: [{ lastUsedAt: 'desc' }, { createdAt: 'desc' }],
        select: { lastUsedAt: true, createdAt: true },
      }),
    ]);

    return {
      id: customer.id,
      name: customer.name,
      email: this.maskCustomerEmail(customer.email),
      phone: this.maskCustomerPhone(customer.phone),
      status: customer.status,
      language: customer.language,
      verification: {
        emailVerified: customer.emailVerifiedAt !== null,
        phoneVerified: customer.phoneVerifiedAt !== null,
        emailVerifiedAt: customer.emailVerifiedAt,
        phoneVerifiedAt: customer.phoneVerifiedAt,
      },
      createdAt: customer.createdAt,
      updatedAt: customer.updatedAt,
      profileCreatedAt: customer.customerProfile?.createdAt ?? null,
      profileUpdatedAt: customer.customerProfile?.updatedAt ?? null,
      sessionActivity: {
        total: sessionCount,
        active: activeSessionCount,
        lastSeenAt: latestSession?.lastUsedAt ?? latestSession?.createdAt ?? null,
      },
      orderHistoryAvailable: false,
    };
  }

  async getCustomerActivity(customerId: string, query: { page?: number; pageSize?: number } = {}) {
    const customer = await this.prisma.user.findFirst({
      where: { id: customerId, roles: { some: { role: 'CUSTOMER' } } },
      select: { id: true },
    });
    if (!customer) throw new NotFoundException('Customer account not found.');

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where = { entityType: 'User', entityId: customer.id };
    const [records, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: { id: true, actorId: true, action: true, before: true, after: true, ipAddress: true, createdAt: true },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    const safeSnapshot = (value: unknown) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
      const source = value as Record<string, unknown>;
      const safe: Record<string, string> = {};
      for (const key of ['status', 'sellerStatus', 'reason']) {
        if (typeof source[key] === 'string') safe[key] = source[key] as string;
      }
      return Object.keys(safe).length ? safe : null;
    };

    return {
      items: records.map((record) => ({
        id: record.id, actorId: record.actorId, action: record.action,
        before: safeSnapshot(record.before), after: safeSnapshot(record.after),
        ipAddress: record.ipAddress, createdAt: record.createdAt,
      })),
      total, page, pageSize, pageCount: Math.ceil(total / pageSize),
    };
  }

  async getAuditLogs(query: {
    action?: string; entityType?: string; actorId?: string; entityId?: string;
    from?: string; to?: string; page?: number; pageSize?: number;
  } = {}) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;
    const parseDate = (value: string | undefined, end: boolean) => {
      if (!value) return undefined;
      const text = value.length === 10
        ? `${value}T${end ? '23:59:59.999' : '00:00:00.000'}+06:00`
        : value;
      const date = new Date(text);
      if (!Number.isFinite(date.getTime())) throw new BadRequestException('Choose a valid audit date range.');
      return date;
    };
    const from = parseDate(query.from, false);
    const to = parseDate(query.to, true);
    if (from && to && from > to) throw new BadRequestException('Audit start date must not be after end date.');
    const where = {
      ...(query.action ? { action: query.action.trim() } : {}),
      ...(query.entityType ? { entityType: query.entityType.trim() } : {}),
      ...(query.actorId ? { actorId: query.actorId } : {}),
      ...(query.entityId ? { entityId: query.entityId } : {}),
      ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize, take: pageSize,
        select: { id: true, actorId: true, action: true, entityType: true, entityId: true, before: true, after: true, ipAddress: true, createdAt: true },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, page, pageSize, pageCount: Math.ceil(total / pageSize) };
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
