import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { normalizePhone } from '../common/phone.js';
import { makeSlug } from '../common/slug.js';
import { RegisterBusinessDto } from './dto/register-business.dto.js';
import { UpdateBranchScheduleDto } from './dto/update-branch-schedule.dto.js';
import { UpdateBranchDeliverySettingsDto } from './dto/update-branch-delivery-settings.dto.js';
import { UpdateBranchLocationDto } from './dto/update-branch-location.dto.js';

export const SELLER_AGREEMENT_VERSION = '1.0';

const businessSelect = {
  businessName: true,
  ownerName: true,
  businessEmail: true,
  businessPhone: true,
  status: true,
  agreementVersion: true,
  rejectionReason: true,
  createdAt: true,
  category: { select: { id: true, nameEn: true, nameBn: true } },
  shops: {
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      branches: {
        select: {
          id: true,
          name: true,
          addressLine: true,
          district: true,
          area: true,
          latitude: true,
          longitude: true,
          phone: true,
          isPrimary: true,
          status: true,
          deliveryAvailable: true,
          openingHours: { orderBy: { dayOfWeek: 'asc' } },
          closures: { orderBy: { startsAt: 'asc' } },
        },
      },
    },
  },
} as const;

@Injectable()
export class SellerService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * FR-SEL-001. Creates the business, a draft shop and its first branch, and
   * gives the account the Business role. Nothing is public until approval.
   */
  async registerBusiness(
    userId: string,
    dto: RegisterBusinessDto,
    ipAddress?: string,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { phoneVerifiedAt: true },
    });

    if (!user || !user.phoneVerifiedAt) {
      throw new BadRequestException(
        'Verify your phone number before registering a business.',
      );
    }

    const category = await this.prisma.category.findFirst({
      where: { id: dto.categoryId, isActive: true, isRestricted: false },
      select: { id: true },
    });

    if (!category) {
      throw new BadRequestException('Choose an available business category.');
    }

    const phone = normalizePhone(dto.businessPhone);

    try {
      await this.prisma.$transaction(async (tx) => {
        // Serialize equal names so concurrent registrations cannot both bypass review.
        await tx.$queryRaw`SELECT 1 AS locked WHERE pg_advisory_xact_lock(hashtextextended(lower(${dto.businessName}), 0)) IS NOT NULL`;
        const sameName = await tx.sellerProfile.count({
          where: {
            businessName: { equals: dto.businessName, mode: 'insensitive' },
          },
        });

        await tx.sellerProfile.create({
          data: {
            userId,
            businessName: dto.businessName,
            ownerName: dto.ownerName,
            categoryId: category.id,
            businessEmail: dto.businessEmail.toLowerCase(),
            businessPhone: phone,
            nameFlagged: sameName > 0,
            agreementVersion: SELLER_AGREEMENT_VERSION,
            shops: {
              create: {
                name: dto.businessName,
                slug: makeSlug(dto.businessName),
                branches: {
                  create: {
                    name: dto.area,
                    addressLine: dto.addressLine,
                    district: dto.district,
                    area: dto.area,
                    latitude: dto.latitude,
                    longitude: dto.longitude,
                    phone,
                    isPrimary: true,
                  },
                },
              },
            },
          },
        });

        await tx.userRole.upsert({
          where: { userId_role: { userId, role: 'BUSINESS' } },
          create: { userId, role: 'BUSINESS' },
          update: {},
        });

        await tx.consentRecord.create({
          data: {
            userId,
            type: 'SELLER_AGREEMENT',
            version: SELLER_AGREEMENT_VERSION,
            ipAddress,
          },
        });
      });
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This account already has a registered business.',
        );
      }
      throw error;
    }

    return this.getBusiness(userId);
  }

  /** FR-SEL-004: replace a seller-owned branch's weekly schedule and closure windows. */
  async updateBranchSchedule(userId: string, branchId: string, dto: UpdateBranchScheduleDto) {
    const days = new Set(dto.openingHours.map((hour) => hour.dayOfWeek));
    if (days.size !== 7 || [0, 1, 2, 3, 4, 5, 6].some((day) => !days.has(day))) {
      throw new BadRequestException('Provide exactly one opening-hours entry for each weekday (0-6).');
    }
    for (const hour of dto.openingHours) {
      if (!hour.isClosed && (!hour.opensAt || !hour.closesAt)) {
        throw new BadRequestException('Open days must include both opening and closing times.');
      }
      if (hour.isClosed && (hour.opensAt || hour.closesAt)) {
        throw new BadRequestException('Closed days cannot include opening or closing times.');
      }
    }
    for (const closure of dto.closures ?? []) {
      if (new Date(closure.endsAt).getTime() <= new Date(closure.startsAt).getTime()) {
        throw new BadRequestException('A temporary closure must end after it starts.');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const branch = await tx.shopBranch.findFirst({
        where: { id: branchId, shop: { sellerId: userId } },
        select: { id: true },
      });
      if (!branch) throw new NotFoundException('Branch not found for this seller.');

      await tx.branchOpeningHour.deleteMany({ where: { branchId } });
      await tx.branchOpeningHour.createMany({
        data: dto.openingHours.map((hour) => ({
          branchId,
          dayOfWeek: hour.dayOfWeek,
          isClosed: hour.isClosed,
          opensAt: hour.isClosed ? null : hour.opensAt!,
          closesAt: hour.isClosed ? null : hour.closesAt!,
        })),
      });

      if (dto.closures !== undefined) {
        await tx.branchClosure.deleteMany({ where: { branchId } });
        if (dto.closures.length) {
          await tx.branchClosure.createMany({
            data: dto.closures.map((closure) => ({
              branchId,
              startsAt: new Date(closure.startsAt),
              endsAt: new Date(closure.endsAt),
              reason: closure.reason,
            })),
          });
        }
      }

      if (dto.deliveryAvailable !== undefined) {
        await tx.shopBranch.update({
          where: { id: branchId },
          data: { deliveryAvailable: dto.deliveryAvailable },
        });
      }

      return tx.shopBranch.findUnique({
        where: { id: branchId },
        include: {
          openingHours: { orderBy: { dayOfWeek: 'asc' } },
          closures: { orderBy: { startsAt: 'asc' } },
        },
      });
    });
  }


  /** FR-SEL-028: returns delivery configuration and branch-owned inventory exceptions. */
  async getBranchDeliverySettings(userId: string, branchId: string) {
    const branch = await this.prisma.shopBranch.findFirst({
      where: { id: branchId, shop: { sellerId: userId } },
      select: {
        id: true,
        deliveryAvailable: true,
        deliverySettings: {
          select: {
            methods: true,
            defaultFreeDeliveryThreshold: true,
            estimatedMinMinutes: true,
            estimatedMaxMinutes: true,
            zones: {
              orderBy: [{ method: 'asc' }, { district: 'asc' }, { area: 'asc' }],
            },
          },
        },
      },
    });
    if (!branch) throw new NotFoundException('Branch not found for this seller.');

    const inventoryItems = await this.prisma.inventory.findMany({
      where: { branchId, listing: { deletedAt: null } },
      select: {
        id: true,
        listing: {
          select: {
            title: true,
            sku: true,
            variant: {
              select: {
                product: { select: { nameEn: true, nameBn: true } },
              },
            },
          },
        },
        deliveryException: { select: { blockedMethods: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return {
      branchId: branch.id,
      deliveryAvailable: branch.deliveryAvailable,
      settings: branch.deliverySettings ?? {
        methods: [],
        defaultFreeDeliveryThreshold: null,
        estimatedMinMinutes: null,
        estimatedMaxMinutes: null,
        zones: [],
      },
      inventoryItems: inventoryItems.map((item) => ({
        inventoryId: item.id,
        sku: item.listing.sku,
        title: item.listing.title,
        productNameEn: item.listing.variant.product.nameEn,
        productNameBn: item.listing.variant.product.nameBn,
        blockedMethods: item.deliveryException?.blockedMethods ?? [],
      })),
    };
  }

  /** FR-SEL-028: atomically replaces one seller-owned branch's delivery settings. */
  async updateBranchDeliverySettings(
    userId: string,
    branchId: string,
    dto: UpdateBranchDeliverySettingsDto,
  ) {
    const validateMinuteRange = (
      min: number | null | undefined,
      max: number | null | undefined,
      label: string,
    ) => {
      if ((min == null) !== (max == null) || (min != null && max != null && min > max)) {
        throw new BadRequestException(`${label} must include a valid minimum and maximum.`);
      }
    };
    const normalize = (value: string) =>
      value.trim().normalize('NFKC').toLocaleLowerCase('en');

    validateMinuteRange(dto.estimatedMinMinutes, dto.estimatedMaxMinutes, 'Default delivery estimate');

    const activeDeliveryMethods = dto.methods.filter((method) => method !== 'PICKUP');
    const zoneKeys = new Set<string>();
    for (const zone of dto.zones) {
      if (zone.method === 'PICKUP' || !dto.methods.includes(zone.method)) {
        throw new BadRequestException('Delivery areas must use an enabled delivery method other than pickup.');
      }
      if (!normalize(zone.district) || !normalize(zone.area)) {
        throw new BadRequestException('Delivery area district and area are required.');
      }
      const key = `${zone.method}:${normalize(zone.district)}:${normalize(zone.area)}`;
      if (zoneKeys.has(key)) throw new BadRequestException('Duplicate delivery area for this method.');
      zoneKeys.add(key);
      validateMinuteRange(zone.estimatedMinMinutes, zone.estimatedMaxMinutes, 'Zone delivery estimate');
    }
    for (const method of activeDeliveryMethods) {
      if (!dto.zones.some((zone) => zone.method === method && zone.isActive !== false)) {
        throw new BadRequestException(`Add at least one active delivery area for ${method}.`);
      }
    }

    const inventoryIds = dto.productExceptions.map((item) => item.inventoryId);
    if (new Set(inventoryIds).size !== inventoryIds.length) {
      throw new BadRequestException('Each inventory item can have only one delivery exception.');
    }
    for (const exception of dto.productExceptions) {
      if (exception.blockedMethods.some((method) => !dto.methods.includes(method))) {
        throw new BadRequestException('A product exception cannot block a method that is not enabled for this branch.');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      // Serialize settings replacement for this branch to avoid two saves interleaving.
      await tx.$queryRaw`SELECT "id" FROM "ShopBranch" WHERE "id" = ${branchId}::uuid FOR UPDATE`;
      const branch = await tx.shopBranch.findFirst({
        where: { id: branchId, shop: { sellerId: userId } },
        select: { id: true },
      });
      if (!branch) throw new NotFoundException('Branch not found for this seller.');

      if (inventoryIds.length) {
        const ownedInventory = await tx.inventory.findMany({
          where: { id: { in: inventoryIds }, branchId },
          select: { id: true },
        });
        if (ownedInventory.length !== inventoryIds.length) {
          throw new BadRequestException('A product exception references inventory outside this branch.');
        }
      }

      const settingsData = {
        methods: dto.methods,
        defaultFreeDeliveryThreshold: dto.defaultFreeDeliveryThreshold ?? null,
        estimatedMinMinutes: dto.estimatedMinMinutes ?? null,
        estimatedMaxMinutes: dto.estimatedMaxMinutes ?? null,
      };
      await tx.branchDeliverySettings.upsert({
        where: { branchId },
        create: { branchId, ...settingsData },
        update: settingsData,
      });

      await tx.deliveryZone.deleteMany({ where: { branchId } });
      if (dto.zones.length) {
        await tx.deliveryZone.createMany({
          data: dto.zones.map((zone) => ({
            branchId,
            method: zone.method,
            district: zone.district.trim(),
            area: zone.area.trim(),
            deliveryFee: zone.deliveryFee,
            freeDeliveryThreshold: zone.freeDeliveryThreshold ?? null,
            estimatedMinMinutes: zone.estimatedMinMinutes ?? null,
            estimatedMaxMinutes: zone.estimatedMaxMinutes ?? null,
            isActive: zone.isActive ?? true,
          })),
        });
      }

      await tx.inventoryDeliveryException.deleteMany({
        where: { inventory: { branchId } },
      });
      const nonEmptyExceptions = dto.productExceptions.filter(
        (item) => item.blockedMethods.length > 0,
      );
      if (nonEmptyExceptions.length) {
        await tx.inventoryDeliveryException.createMany({
          data: nonEmptyExceptions.map((item) => ({
            inventoryId: item.inventoryId,
            blockedMethods: item.blockedMethods,
          })),
        });
      }

      await tx.shopBranch.update({
        where: { id: branchId },
        data: { deliveryAvailable: activeDeliveryMethods.length > 0 },
      });
    });

    return this.getBranchDeliverySettings(userId, branchId);
  }

  /** FR-SEL-004: move the map pin for a branch owned by the signed-in seller. */
  async updateBranchLocation(
    userId: string,
    branchId: string,
    dto: UpdateBranchLocationDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // Lock the target row, then verify ownership before writing coordinates.
      await tx.$queryRaw`SELECT "id" FROM "ShopBranch" WHERE "id" = ${branchId}::uuid FOR UPDATE`;
      const branch = await tx.shopBranch.findFirst({
        where: { id: branchId, shop: { sellerId: userId } },
        select: { id: true },
      });
      if (!branch) throw new NotFoundException('Branch not found for this seller.');

      const updated = await tx.shopBranch.update({
        where: { id: branchId },
        data: { latitude: dto.latitude, longitude: dto.longitude },
        select: { id: true, latitude: true, longitude: true },
      });
      return {
        branchId: updated.id,
        latitude: updated.latitude,
        longitude: updated.longitude,
      };
    });
  }

  /** Always scoped to the signed-in seller. */
  async getBusiness(userId: string) {
    const business = await this.prisma.sellerProfile.findUnique({
      where: { userId },
      select: businessSelect,
    });

    if (!business) {
      throw new NotFoundException('No business is registered for this account.');
    }

    return business;
  }

  /** FR-SEL-031/032: seller-scoped operational snapshot. Online orders remain explicitly unavailable until the order API is merged. */
  async getDashboard(userId: string) {
    const from = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const saleWhere = { sellerId: userId, soldAt: { gte: from } } as const;
    const [profile, shops, branches, listingGroups, inventoryTotals, stockCounts, saleGroups, recentSales] = await Promise.all([
      this.prisma.sellerProfile.findUnique({
        where: { userId },
        select: { businessName: true, status: true, rejectionReason: true },
      }),
      this.prisma.shop.count({ where: { sellerId: userId } }),
      this.prisma.shopBranch.count({ where: { shop: { sellerId: userId } } }),
      this.prisma.listing.groupBy({
        by: ['status'],
        where: { deletedAt: null, shop: { sellerId: userId } },
        _count: { _all: true },
      }),
      this.prisma.inventory.aggregate({
        where: { listing: { deletedAt: null, shop: { sellerId: userId } } },
        _count: { _all: true },
        _sum: { onHand: true, reserved: true },
      }),
      this.prisma.$queryRaw<Array<{ lowStock: bigint; outOfStock: bigint }>>`
        SELECT
          COUNT(*) FILTER (WHERE i."onHand" - i."reserved" <= 0)::bigint AS "outOfStock",
          COUNT(*) FILTER (WHERE i."onHand" - i."reserved" > 0 AND i."onHand" - i."reserved" <= i."lowStockThreshold")::bigint AS "lowStock"
        FROM "Inventory" i
        INNER JOIN "Listing" l ON l."id" = i."listingId"
        INNER JOIN "Shop" s ON s."id" = l."shopId"
        WHERE s."sellerId" = ${userId}::uuid AND l."deletedAt" IS NULL
      `,
      this.prisma.offlineSale.groupBy({
        by: ['status'],
        where: saleWhere,
        _sum: { totalAmount: true },
        _count: { _all: true },
      }),
      this.prisma.offlineSale.findMany({
        where: { ...saleWhere, status: 'COMPLETED' },
        orderBy: [{ soldAt: 'desc' }, { id: 'desc' }],
        take: 6,
        select: {
          id: true,
          soldAt: true,
          totalAmount: true,
          branch: { select: { name: true } },
        },
      }),
    ]);

    const listingCount = (status: string) =>
      listingGroups.find((entry) => entry.status === status)?._count._all ?? 0;
    const completed = saleGroups.find((entry) => entry.status === 'COMPLETED');
    const voided = saleGroups.find((entry) => entry.status === 'VOIDED');
    return {
      profile: profile ?? { businessName: null, status: 'NOT_REGISTERED', rejectionReason: null },
      shops,
      branches,
      listings: {
        total: listingGroups.reduce((sum, entry) => sum + entry._count._all, 0),
        active: listingCount('ACTIVE'),
        draft: listingCount('DRAFT'),
        inactive: listingCount('INACTIVE'),
        archived: listingCount('ARCHIVED'),
      },
      inventory: {
        records: inventoryTotals._count._all,
        onHand: Number(inventoryTotals._sum.onHand ?? 0),
        reserved: Number(inventoryTotals._sum.reserved ?? 0),
        available: Number(inventoryTotals._sum.onHand ?? 0) - Number(inventoryTotals._sum.reserved ?? 0),
        lowStock: Number(stockCounts[0]?.lowStock ?? 0),
        outOfStock: Number(stockCounts[0]?.outOfStock ?? 0),
      },
      offlineSales30Days: {
        completedCount: completed?._count._all ?? 0,
        voidedCount: voided?._count._all ?? 0,
        completedAmount: Number(completed?._sum.totalAmount ?? 0),
        voidedAmount: Number(voided?._sum.totalAmount ?? 0),
        recent: recentSales.map((sale) => ({
          id: sale.id,
          soldAt: sale.soldAt,
          totalAmount: Number(sale.totalAmount),
          branchName: sale.branch.name,
        })),
      },
      onlineOrders: {
        available: false,
        reason: 'ORDER_API_NOT_MERGED',
      },
      period: { from, to: new Date() },
    };
  }

}
