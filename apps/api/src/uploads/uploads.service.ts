import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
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

const LINK_SECONDS = 300;
const MAX_PENDING_UPLOADS = 20;

/**
 * A PENDING row is only a reserved slot: the browser asks for it and sends the
 * bytes straight afterwards (see submitVerification in the web app), so nothing
 * is stored yet. Slots nobody filled would otherwise count against the limit
 * forever and lock the user out. Uploaded files are never touched here.
 */
export function pendingUploadTtlSeconds(): number {
  const raw = process.env.UPLOAD_PENDING_TTL_SECONDS?.trim();
  if (!raw) return 3600;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 60 || value > 7 * 24 * 3600) {
    throw new Error('UPLOAD_PENDING_TTL_SECONDS must be between 60 and 604800.');
  }
  return value;
}

@Injectable()
export class UploadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageProvider,
    private readonly jwt: JwtService,
  ) {}

  /** All uploads are private. Public media will need its own purpose. */
  async create(userId: string, dto: CreateUploadDto) {
    // Drop this user's expired empty slots first (never uploaded content).
    await this.prisma.storedFile.deleteMany({
      where: {
        ownerUserId: userId,
        status: 'PENDING',
        createdAt: { lt: new Date(Date.now() - pendingUploadTtlSeconds() * 1000) },
      },
    });
    const pending = await this.prisma.storedFile.count({
      where: { ownerUserId: userId, status: 'PENDING' },
    });
    if (pending >= MAX_PENDING_UPLOADS) {
      throw new ConflictException('Too many unfinished uploads.');
    }

    const id = randomUUID();
    await this.prisma.storedFile.create({
      data: {
        id,
        ownerUserId: userId,
        objectKey: `private/${userId}/${id}`,
        mime: dto.mime,
        sizeBytes: dto.size,
      },
    });

    return { fileId: id, uploadUrl: `/api/v1/uploads/${id}/content` };
  }

  async receive(userId: string, fileId: string, body: Readable) {
    const file = await this.prisma.storedFile.findFirst({
      where: { id: fileId, ownerUserId: userId },
    });
    if (!file) throw new NotFoundException('Upload not found.');
    // An uploaded file is never replaced, so reviewed evidence cannot change.
    if (file.status !== 'PENDING') {
      throw new ConflictException('This file was already uploaded.');
    }
    if (file.createdAt.getTime() < Date.now() - pendingUploadTtlSeconds() * 1000) {
      throw new GoneException('This upload slot expired. Start the upload again.');
    }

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

    const data = Buffer.concat(chunks);
    if (detectMime(data) !== file.mime) {
      throw new UnprocessableEntityException(
        'The file content does not match an allowed type.',
      );
    }

    await this.storage.put(file.objectKey, data);
    const updated = await this.prisma.storedFile.updateMany({
      where: { id: file.id, status: 'PENDING' },
      data: { status: 'UPLOADED', sizeBytes: size },
    });
    if (updated.count !== 1) {
      throw new ConflictException('This file was already uploaded.');
    }

    return { fileId: file.id, status: 'UPLOADED' };
  }

  private secret() {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) throw new Error('JWT_ACCESS_SECRET is not configured.');
    // A distinct key, so a file link can never work as an access token.
    return `file-link:${secret}`;
  }

  /** The caller must authorise access to the file before asking for a link. */
  async createLink(fileId: string) {
    const token = await this.jwt.signAsync(
      { fid: fileId },
      { secret: this.secret(), expiresIn: LINK_SECONDS },
    );
    return { url: `/api/v1/files/${token}`, expiresInSeconds: LINK_SECONDS };
  }

  async readByLink(token: string) {
    let fileId: string;
    try {
      ({ fid: fileId } = await this.jwt.verifyAsync<{ fid: string }>(token, {
        secret: this.secret(),
      }));
    } catch {
      throw new NotFoundException('This link is invalid or has expired.');
    }

    const file = await this.prisma.storedFile.findFirst({
      where: { id: fileId, status: 'UPLOADED' },
    });
    if (!file) throw new NotFoundException('File not found.');

    return { mime: file.mime, data: await this.storage.get(file.objectKey) };
  }
}
