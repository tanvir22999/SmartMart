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
}
