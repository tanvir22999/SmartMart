import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageProvider } from '../storage/storage.provider.js';
import { CreateUploadDto } from './dto/create-upload.dto.js';
import { detectMime, MAX_UPLOAD_BYTES } from './file-type.js';
import { stripImageMetadata } from './strip-image-metadata.js';

const LINK_SECONDS = 300;
const AVATAR_LINK_SECONDS = 60 * 60;
const MAX_PENDING_UPLOADS = 20;
const UNATTACHED_UPLOAD_TTL_MS = 24 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

type AvatarFileLinkPayload = {
  fid: string;
  uid: string;
  type: 'profile-avatar';
};

type VerificationFileLinkPayload = {
  fid: string;
  adminId: string;
  documentId: string;
  type: 'verification-document';
};

@Injectable()
export class UploadsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(UploadsService.name);
  private cleanupTimer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageProvider,
    private readonly jwt: JwtService,
  ) {}

  async onModuleInit() {
    try {
      const removed = await this.cleanupExpiredUploads();
      if (removed > 0) this.logger.log(`Removed ${removed} expired private uploads.`);
    } catch {
      this.logger.error('Initial expired-upload cleanup failed; it will retry hourly.');
    }

    this.cleanupTimer = setInterval(() => {
      void this.cleanupExpiredUploads().catch(() => {
        this.logger.error('Expired-upload cleanup failed; it will retry on the next cycle.');
      });
    }, CLEANUP_INTERVAL_MS);
    this.cleanupTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
  }

  /**
   * Expire only unattached uploads. Mark rows first so a concurrent verification
   * submission cannot attach a file while its storage object is being removed.
   */
  async cleanupExpiredUploads(now = new Date()): Promise<number> {
    await this.prisma.storedFile.updateMany({
      where: {
        status: { in: ['PENDING', 'UPLOADING', 'UPLOADED'] },
        expiresAt: { lte: now },
        document: null,
        avatarFor: null,
        listingMedia: null,
      },
      data: { status: 'EXPIRED' },
    });

    const expired = await this.prisma.storedFile.findMany({
      where: { status: 'EXPIRED', document: null, avatarFor: null, listingMedia: null },
      select: { id: true, objectKey: true },
    });
    const removedIds: string[] = [];

    for (const file of expired) {
      try {
        await this.storage.delete(file.objectKey);
        removedIds.push(file.id);
      } catch {
        // Keep the EXPIRED row so the next cleanup cycle can retry safely.
        this.logger.error('Could not remove an expired private upload object.');
      }
    }

    if (removedIds.length > 0) {
      await this.prisma.storedFile.deleteMany({
        where: {
          id: { in: removedIds },
          status: 'EXPIRED',
          document: null,
          avatarFor: null,
          listingMedia: null,
        },
      });
    }

    return removedIds.length;
  }

  /** All uploads are private. Public media will need its own purpose. */
  async create(userId: string, dto: CreateUploadDto) {
    await this.cleanupExpiredUploads();
    const id = randomUUID();
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      // Serialize per-account creation so parallel requests cannot exceed the cap.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      const pending = await tx.storedFile.count({
        where: {
          ownerUserId: userId,
          status: { in: ['PENDING', 'UPLOADING', 'UPLOADED'] },
          expiresAt: { gt: now },
          document: null,
        },
      });
      if (pending >= MAX_PENDING_UPLOADS) {
        throw new ConflictException('Too many unfinished uploads.');
      }

      await tx.storedFile.create({
        data: {
          id,
          ownerUserId: userId,
          objectKey: `private/${userId}/${id}`,
          mime: dto.mime,
          sizeBytes: dto.size,
          expiresAt: new Date(now.getTime() + UNATTACHED_UPLOAD_TTL_MS),
        },
      });
    });

    return {
      fileId: id,
      uploadUrl: `/api/v1/uploads/${id}/content`,
      expiresInSeconds: UNATTACHED_UPLOAD_TTL_MS / 1000,
    };
  }

  async receive(userId: string, fileId: string, body: Readable) {
    const file = await this.prisma.storedFile.findFirst({
      where: { id: fileId, ownerUserId: userId },
    });
    if (!file) throw new NotFoundException('Upload not found.');
    if (file.status !== 'PENDING') {
      throw new ConflictException('This file was already uploaded or is being uploaded.');
    }
    if (!file.expiresAt || file.expiresAt <= new Date()) {
      throw new NotFoundException('Upload has expired.');
    }

    // Claim the file before writing bytes so concurrent PUTs cannot overwrite it.
    const claimed = await this.prisma.storedFile.updateMany({
      where: {
        id: file.id,
        ownerUserId: userId,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
      data: { status: 'UPLOADING' },
    });
    if (claimed.count !== 1) {
      throw new ConflictException('This file was already uploaded or is being uploaded.');
    }

    try {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of body) {
        size += (chunk as Buffer).length;
        if (size > MAX_UPLOAD_BYTES) {
          throw new PayloadTooLargeException('The file is larger than 5 MB.');
        }
        chunks.push(chunk as Buffer);
      }
      if (size === 0) throw new BadRequestException('The file is empty.');

      const receivedData = Buffer.concat(chunks);
      if (detectMime(receivedData) !== file.mime) {
        throw new UnprocessableEntityException(
          'The file content does not match an allowed type.',
        );
      }
      // Strip GPS/EXIF and other embedded metadata server-side for every image.
      let data: Buffer = receivedData;
      if (file.mime.startsWith('image/')) {
        try {
          data = stripImageMetadata(receivedData, file.mime);
        } catch {
          throw new UnprocessableEntityException('The image is invalid or its metadata could not be safely removed.');
        }
      }

      await this.storage.put(file.objectKey, data);
      const updated = await this.prisma.storedFile.updateMany({
        where: {
          id: file.id,
          status: 'UPLOADING',
          expiresAt: { gt: new Date() },
        },
        data: { status: 'UPLOADED', sizeBytes: data.length },
      });
      if (updated.count !== 1) {
        await this.storage.delete(file.objectKey);
        throw new ConflictException('This file has expired.');
      }

      return { fileId: file.id, status: 'UPLOADED' };
    } catch (error) {
      try {
        await this.storage.delete(file.objectKey);
      } catch {
        this.logger.error('Could not remove a partial upload object.');
      }
      await this.prisma.storedFile.updateMany({
        where: { id: file.id, status: 'UPLOADING' },
        data: { status: 'PENDING' },
      });
      throw error;
    }
  }

  /** Public file access is granted only while its listing is publicly visible. */
  async readPublicListingMedia(mediaId: string) {
    const media = await this.prisma.listingMedia.findFirst({
      where: {
        id: mediaId,
        type: 'IMAGE',
        file: { is: { status: 'UPLOADED' } },
        listing: {
          is: {
            status: 'ACTIVE',
            deletedAt: null,
            shop: { is: { status: 'ACTIVE', seller: { is: { status: 'APPROVED' } } } },
            variant: {
              is: {
                product: {
                  is: {
                    status: 'ACTIVE',
                    category: { is: { isActive: true, isRestricted: false } },
                  },
                },
              },
            },
          },
        },
      },
      select: { file: { select: { mime: true, objectKey: true } } },
    });
    if (!media?.file || !['image/jpeg', 'image/png', 'image/webp'].includes(media.file.mime)) {
      throw new NotFoundException('Listing image not found.');
    }
    return { mime: media.file.mime, data: await this.storage.get(media.file.objectKey) };
  }

  /** Issue a short-lived URL only for the file currently selected as this user's avatar. */
  async createAvatarLink(fileId: string, userId: string) {
    const [file, user] = await Promise.all([
      this.prisma.storedFile.findFirst({
        where: {
          id: fileId,
          ownerUserId: userId,
          status: 'UPLOADED',
          mime: { in: ['image/jpeg', 'image/png', 'image/webp'] },
        },
        select: { id: true },
      }),
      this.prisma.user.findFirst({
        where: { id: userId, avatarFileId: fileId, status: 'ACTIVE' },
        select: { id: true },
      }),
    ]);
    if (!file || !user) throw new NotFoundException('Avatar not found.');

    const token = await this.jwt.signAsync(
      { fid: fileId, uid: userId, type: 'profile-avatar' },
      { secret: this.secret(), expiresIn: AVATAR_LINK_SECONDS },
    );
    return { url: `/api/v1/files/avatar/${token}`, expiresInSeconds: AVATAR_LINK_SECONDS };
  }

  async readAvatarByLink(token: string) {
    let payload: AvatarFileLinkPayload;
    try {
      payload = await this.jwt.verifyAsync<AvatarFileLinkPayload>(token, {
        secret: this.secret(),
      });
    } catch {
      throw new NotFoundException('This avatar link is invalid or has expired.');
    }
    if (
      payload.type !== 'profile-avatar' ||
      typeof payload.fid !== 'string' ||
      typeof payload.uid !== 'string'
    ) {
      throw new NotFoundException('This avatar link is invalid or has expired.');
    }

    const [file, user] = await Promise.all([
      this.prisma.storedFile.findFirst({
        where: {
          id: payload.fid,
          ownerUserId: payload.uid,
          status: 'UPLOADED',
          mime: { in: ['image/jpeg', 'image/png', 'image/webp'] },
        },
      }),
      this.prisma.user.findFirst({
        where: { id: payload.uid, avatarFileId: payload.fid, status: 'ACTIVE' },
        select: { id: true },
      }),
    ]);
    if (!file || !user) throw new NotFoundException('Avatar not found.');
    return { mime: file.mime, data: await this.storage.get(file.objectKey) };
  }

  private secret() {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) throw new Error('JWT_ACCESS_SECRET is not configured.');
    // A distinct key, so a file link can never work as an access token.
    return `file-link:${secret}`;
  }

  /** The caller must authorise access to the file before asking for a link. */
  async createLink(fileId: string, adminId: string, documentId: string) {
    const token = await this.jwt.signAsync(
      { fid: fileId, adminId, documentId, type: 'verification-document' },
      { secret: this.secret(), expiresIn: LINK_SECONDS },
    );
    return { url: `/api/v1/files/${token}`, expiresInSeconds: LINK_SECONDS };
  }

  async readByLink(token: string, ipAddress?: string) {
    let payload: VerificationFileLinkPayload;
    try {
      payload = await this.jwt.verifyAsync<VerificationFileLinkPayload>(token, {
        secret: this.secret(),
      });
    } catch {
      throw new NotFoundException('This link is invalid or has expired.');
    }

    if (
      payload.type !== 'verification-document' ||
      typeof payload.fid !== 'string' ||
      typeof payload.adminId !== 'string' ||
      typeof payload.documentId !== 'string'
    ) {
      throw new NotFoundException('This link is invalid or has expired.');
    }

    const [file, document, admin] = await Promise.all([
      this.prisma.storedFile.findFirst({
        where: { id: payload.fid, status: 'UPLOADED', document: { isNot: null } },
      }),
      this.prisma.verificationDocument.findFirst({
        where: { id: payload.documentId, fileId: payload.fid },
        select: { id: true },
      }),
      this.prisma.user.findFirst({
        where: {
          id: payload.adminId,
          status: 'ACTIVE',
          roles: { some: { role: 'ADMIN' } },
        },
        select: { id: true },
      }),
    ]);
    if (!file || !document || !admin) {
      throw new NotFoundException('File not found.');
    }

    const data = await this.storage.get(file.objectKey);
    await this.prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: 'VERIFICATION_DOCUMENT_VIEW',
        entityType: 'VerificationDocument',
        entityId: document.id,
        ipAddress,
      },
    });

    return { mime: file.mime, data };
  }
}
