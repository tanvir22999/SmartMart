import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { UploadsService } from '../uploads/uploads.service.js';
import { EmailOtpService } from '../auth/email-otp.service.js';
import { normalizePhone } from '../common/phone.js';
import { UpdateCustomerProfileDto } from './dto/update-customer-profile.dto.js';
import { RequestContactChangeDto } from './dto/request-contact-change.dto.js';
import { CreateCustomerAddressDto, UpdateCustomerAddressDto } from './dto/customer-address.dto.js';

type CustomerAddressView = {
  id: string;
  label: string | null;
  recipient: string;
  phone: string;
  district: string;
  area: string;
  line: string;
  lat: number | null;
  lng: number | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const AVATAR_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

@Injectable()
export class CustomerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
    private readonly emailOtp: EmailOtpService,
  ) {}

  private normalizeEmail(value: string) {
    return value.trim().toLowerCase();
  }

  private maskEmail(value: string) {
    const [local = '', domain = '***'] = value.split('@');
    return `${local.slice(0, 2) || '**'}***@${domain}`;
  }

  private maskPhone(value: string) {
    return `******${value.slice(-4)}`;
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        pendingEmail: true,
        pendingPhone: true,
        language: true,
        avatarFileId: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!user) throw new NotFoundException('Account not found.');

    const avatar = user.avatarFileId
      ? await this.uploads.createAvatarLink(user.avatarFileId, userId)
      : null;

    return {
      ...user,
      avatarUrl: avatar?.url ?? null,
      avatarUrlExpiresInSeconds: avatar?.expiresInSeconds ?? null,
    };
  }

  async updateProfile(userId: string, dto: UpdateCustomerProfileDto, ipAddress?: string) {
    const before = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, language: true, avatarFileId: true },
    });
    if (!before) throw new NotFoundException('Account not found.');

    if (dto.avatarFileId) {
      const file = await this.prisma.storedFile.findFirst({
        where: {
          id: dto.avatarFileId,
          ownerUserId: userId,
          status: 'UPLOADED',
          mime: { in: AVATAR_MIME_TYPES },
          sizeBytes: { lte: MAX_AVATAR_BYTES },
          expiresAt: { gt: new Date() },
        },
        select: { id: true },
      });
      if (!file) {
        throw new BadRequestException('Choose an uploaded JPEG, PNG or WebP image no larger than 5 MB.');
      }
    }

    const data = {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.language !== undefined ? { language: dto.language } : {}),
      ...(dto.avatarFileId !== undefined ? { avatarFileId: dto.avatarFileId } : {}),
    };

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Provide at least one profile field to update.');
    }

    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: userId },
        data,
        select: { name: true, language: true, avatarFileId: true },
      });

      // Attached avatars no longer expire with temporary uploads. Replaced or
      // removed avatars get a short grace period before private-file cleanup.
      if (dto.avatarFileId !== undefined) {
        const now = new Date();
        if (dto.avatarFileId) {
          await tx.storedFile.updateMany({
            where: { id: dto.avatarFileId, ownerUserId: userId, status: 'UPLOADED' },
            data: { expiresAt: null },
          });
        }
        if (before.avatarFileId && before.avatarFileId !== dto.avatarFileId) {
          await tx.storedFile.updateMany({
            where: { id: before.avatarFileId, ownerUserId: userId, status: 'UPLOADED' },
            data: { expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000) },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'CUSTOMER_PROFILE_UPDATE',
          entityType: 'User',
          entityId: userId,
          before: {
            name: before.name,
            language: before.language,
            avatarFileId: before.avatarFileId,
          },
          after: {
            name: updated.name,
            language: updated.language,
            avatarFileId: updated.avatarFileId,
          },
          ipAddress,
        },
      });
    });

    return this.getProfile(userId);
  }

  async requestContactChange(userId: string, dto: RequestContactChangeDto) {
    if (Boolean(dto.email) === Boolean(dto.phone)) {
      throw new BadRequestException('Provide exactly one new email address or phone number.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, phone: true, pendingEmail: true, pendingPhone: true },
    });
    if (!user) throw new NotFoundException('Account not found.');

    const purpose = dto.email ? 'EMAIL_CHANGE' : 'PHONE_CHANGE';
    const target = dto.email
      ? this.normalizeEmail(dto.email)
      : normalizePhone(dto.phone!);
    const currentEmail = user.email?.trim().toLowerCase() ?? null;
    const currentPhone = user.phone ? normalizePhone(user.phone) : null;
    if ((purpose === 'EMAIL_CHANGE' && target === currentEmail) ||
        (purpose === 'PHONE_CHANGE' && target === currentPhone)) {
      throw new BadRequestException('This is already your verified contact address.');
    }

    const duplicate = await this.prisma.user.findFirst({
      where: {
        id: { not: userId },
        OR: dto.email
          ? [{ email: target }, { pendingEmail: target }]
          : [{ phone: target }, { pendingPhone: target }],
      },
      select: { id: true },
    });
    if (duplicate) throw new ConflictException('This email or phone is already in use.');

    const now = new Date();
    const otp = randomInt(100000, 1000000).toString();
    const codeHash = await hash(otp);
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
        const lockKey = `${purpose}:${target}`;
        await tx.$queryRaw`WITH advisory_lock AS MATERIALIZED (
          SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))
        )
        SELECT 1 AS "locked" FROM advisory_lock`;
        const reservedContact = await tx.user.findFirst({
          where: {
            id: { not: userId },
            OR: dto.email
              ? [{ email: target }, { pendingEmail: target }]
              : [{ phone: target }, { pendingPhone: target }],
          },
          select: { id: true },
        });
        if (reservedContact) throw new ConflictException('This email or phone is already in use.');
        const latest = await tx.verificationCode.findFirst({
          where: { userId, purpose, target },
          orderBy: { createdAt: 'desc' },
        });
        if (latest && now.getTime() - latest.createdAt.getTime() < 60 * 1000) {
          throw new HttpException('Please wait 60 seconds before requesting another code.', HttpStatus.TOO_MANY_REQUESTS);
        }
        const recentCount = await tx.verificationCode.count({
          where: { purpose, target, createdAt: { gte: new Date(now.getTime() - 60 * 60 * 1000) } },
        });
        if (recentCount >= 5) {
          throw new HttpException('The verification request limit has been reached.', HttpStatus.TOO_MANY_REQUESTS);
        }
        await tx.verificationCode.updateMany({
          where: { userId, purpose, target, consumedAt: null },
          data: { consumedAt: now },
        });
        await tx.user.update({
          where: { id: userId },
          data: dto.email ? { pendingEmail: target } : { pendingPhone: target },
        });
        await tx.verificationCode.create({
          data: { userId, purpose, target, codeHash, expiresAt },
        });
      });
    } catch (error: unknown) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
        throw new ConflictException('This email or phone is already in use.');
      }
      throw error;
    }

    let deliveryStatus: 'SENT' | 'FAILED' | 'NOT_CONFIGURED' | 'DEV_LOG_ONLY';
    if (purpose === 'EMAIL_CHANGE') {
      const sent = await this.emailOtp.sendOtpEmail({
        to: target,
        name: user.name,
        otp,
        expiresInMinutes: 5,
      });
      deliveryStatus = sent ? 'SENT' : 'FAILED';
    } else {
      deliveryStatus = process.env.NODE_ENV === 'production' ? 'NOT_CONFIGURED' : 'DEV_LOG_ONLY';
    }

    if (process.env.NODE_ENV !== 'production') {
      const masked = purpose === 'EMAIL_CHANGE' ? this.maskEmail(target) : this.maskPhone(target);
      console.info(`[DEV OTP] ${purpose} (${masked}): ${otp}`);
    }

    return {
      message: 'A verification code was sent to the new contact. The current contact remains active until verification succeeds.',
      purpose,
      target,
      deliveryStatus,
      expiresInSeconds: 300,
      retryAfterSeconds: 60,
    };
  }

  async listAddresses(userId: string): Promise<CustomerAddressView[]> {
    return this.prisma.$queryRaw<CustomerAddressView[]> `
      SELECT
        "id", "label", "recipient", "phone", "district", "area", "line",
        ST_Y("location"::geometry) AS "lat",
        ST_X("location"::geometry) AS "lng",
        "isDefault", "createdAt", "updatedAt"
      FROM "CustomerAddress"
      WHERE "userId" = ${userId}::uuid AND "deletedAt" IS NULL
      ORDER BY "isDefault" DESC, "createdAt" ASC, "id" ASC
    `;
  }

  private assertAddressCoordinates(lat: number | null | undefined, lng: number | null | undefined) {
    if ((lat === undefined) !== (lng === undefined)) {
      throw new BadRequestException('Provide both latitude and longitude for a map pin.');
    }
    if ((lat === null) !== (lng === null)) {
      throw new BadRequestException('Latitude and longitude must both be set or both be cleared.');
    }
  }

  private async loadAddressView(userId: string, addressId: string) {
    const addresses = await this.listAddresses(userId);
    const address = addresses.find((item) => item.id === addressId);
    if (!address) throw new NotFoundException('Delivery address not found.');
    return address;
  }

  async createAddress(userId: string, dto: CreateCustomerAddressDto, ipAddress?: string) {
    this.assertAddressCoordinates(dto.lat, dto.lng);
    const addressId = await this.prisma.$transaction(async (tx) => {
      // Serialize writes for this customer to protect the 10-address cap and
      // the exactly-one-default invariant from concurrent requests.
      await tx.$queryRaw `SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      const activeCount = await tx.customerAddress.count({
        where: { userId, deletedAt: null },
      });
      if (activeCount >= 10) {
        throw new ConflictException('You can save up to 10 delivery addresses. Remove one before adding another.');
      }

      const isDefault = activeCount === 0 || dto.isDefault === true;
      if (isDefault) {
        await tx.customerAddress.updateMany({
          where: { userId, deletedAt: null, isDefault: true },
          data: { isDefault: false },
        });
      }

      const address = await tx.customerAddress.create({
        data: {
          userId,
          label: dto.label?.trim() || null,
          recipient: dto.recipient.trim(),
          phone: normalizePhone(dto.phone),
          district: dto.district.trim(),
          area: dto.area.trim(),
          line: dto.line.trim(),
          isDefault,
        },
      });

      if (typeof dto.lat === 'number' && typeof dto.lng === 'number') {
        await tx.$executeRaw `
          UPDATE "CustomerAddress"
          SET "location" = ST_SetSRID(ST_MakePoint(${dto.lng}, ${dto.lat}), 4326)::geography
          WHERE "id" = ${address.id}::uuid AND "userId" = ${userId}::uuid
        `;
      }

      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'CUSTOMER_ADDRESS_CREATE',
          entityType: 'CustomerAddress',
          entityId: address.id,
          after: {
            label: address.label,
            recipient: address.recipient,
            phone: address.phone,
            district: address.district,
            area: address.area,
            line: address.line,
            lat: dto.lat ?? null,
            lng: dto.lng ?? null,
            isDefault: address.isDefault,
          },
          ipAddress,
        },
      });
      return address.id;
    });

    return this.loadAddressView(userId, addressId);
  }

  async updateAddress(
    userId: string,
    addressId: string,
    dto: UpdateCustomerAddressDto,
    ipAddress?: string,
  ) {
    this.assertAddressCoordinates(dto.lat, dto.lng);
    if (Object.values(dto).every((value) => value === undefined)) {
      throw new BadRequestException('Provide at least one delivery address field to update.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw `SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      const before = await tx.customerAddress.findFirst({
        where: { id: addressId, userId, deletedAt: null },
      });
      if (!before) throw new NotFoundException('Delivery address not found.');

      const data: {
        label?: string | null;
        recipient?: string;
        phone?: string;
        district?: string;
        area?: string;
        line?: string;
        isDefault?: boolean;
      } = {};
      if (dto.label !== undefined) data.label = dto.label?.trim() || null;
      if (dto.recipient !== undefined) data.recipient = dto.recipient.trim();
      if (dto.phone !== undefined) data.phone = normalizePhone(dto.phone);
      if (dto.district !== undefined) data.district = dto.district.trim();
      if (dto.area !== undefined) data.area = dto.area.trim();
      if (dto.line !== undefined) data.line = dto.line.trim();

      let promoteAddressId: string | null = null;
      if (dto.isDefault === true) {
        await tx.customerAddress.updateMany({
          where: { userId, deletedAt: null, isDefault: true },
          data: { isDefault: false },
        });
        data.isDefault = true;
      } else if (dto.isDefault === false) {
        if (before.isDefault) {
          const fallback = await tx.customerAddress.findFirst({
            where: { userId, deletedAt: null, id: { not: addressId } },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            select: { id: true },
          });
          if (fallback) {
            data.isDefault = false;
            promoteAddressId = fallback.id;
          } else {
            // A customer's only active address must remain the default.
            data.isDefault = true;
          }
        } else {
          data.isDefault = false;
        }
      }

      const updated = await tx.customerAddress.update({
        where: { id: addressId },
        data,
      });
      if (promoteAddressId) {
        await tx.customerAddress.update({
          where: { id: promoteAddressId },
          data: { isDefault: true },
        });
      }

      if (dto.lat !== undefined && dto.lng !== undefined) {
        if (dto.lat === null && dto.lng === null) {
          await tx.$executeRaw `
            UPDATE "CustomerAddress" SET "location" = NULL
            WHERE "id" = ${addressId}::uuid AND "userId" = ${userId}::uuid
          `;
        } else if (typeof dto.lat === 'number' && typeof dto.lng === 'number') {
          await tx.$executeRaw `
            UPDATE "CustomerAddress"
            SET "location" = ST_SetSRID(ST_MakePoint(${dto.lng}, ${dto.lat}), 4326)::geography
            WHERE "id" = ${addressId}::uuid AND "userId" = ${userId}::uuid
          `;
        }
      }

      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'CUSTOMER_ADDRESS_UPDATE',
          entityType: 'CustomerAddress',
          entityId: addressId,
          before: {
            label: before.label,
            recipient: before.recipient,
            phone: before.phone,
            district: before.district,
            area: before.area,
            line: before.line,
            isDefault: before.isDefault,
          },
          after: {
            label: updated.label,
            recipient: updated.recipient,
            phone: updated.phone,
            district: updated.district,
            area: updated.area,
            line: updated.line,
            lat: dto.lat === undefined ? 'unchanged' : dto.lat,
            lng: dto.lng === undefined ? 'unchanged' : dto.lng,
            isDefault: updated.isDefault,
          },
          ipAddress,
        },
      });
    });

    return this.loadAddressView(userId, addressId);
  }

  async deleteAddress(userId: string, addressId: string, ipAddress?: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw `SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      const before = await tx.customerAddress.findFirst({
        where: { id: addressId, userId, deletedAt: null },
      });
      if (!before) throw new NotFoundException('Delivery address not found.');

      const fallback = before.isDefault
        ? await tx.customerAddress.findFirst({
            where: { userId, deletedAt: null, id: { not: addressId } },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            select: { id: true },
          })
        : null;
      const deletedAt = new Date();

      await tx.customerAddress.update({
        where: { id: addressId },
        data: { deletedAt, isDefault: false },
      });
      if (fallback) {
        await tx.customerAddress.update({
          where: { id: fallback.id },
          data: { isDefault: true },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'CUSTOMER_ADDRESS_DELETE',
          entityType: 'CustomerAddress',
          entityId: addressId,
          before: {
            recipient: before.recipient,
            district: before.district,
            area: before.area,
            line: before.line,
            isDefault: before.isDefault,
          },
          after: { deletedAt: deletedAt.toISOString() },
          ipAddress,
        },
      });
    });
  }

}
