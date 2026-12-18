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
    if ((purpose === 'EMAIL_CHANGE' && target === user.email) ||
        (purpose === 'PHONE_CHANGE' && target === user.phone)) {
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
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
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
}
