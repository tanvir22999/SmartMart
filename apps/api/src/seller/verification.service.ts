import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  REQUIRED_DOCUMENTS,
  SubmitVerificationDto,
} from './dto/submit-verification.dto.js';

/** FR-SEL-002. */
@Injectable()
export class VerificationService {
  constructor(private readonly prisma: PrismaService) {}

  async submit(userId: string, dto: SubmitVerificationDto) {
    const types = new Set(dto.documents.map((d) => d.type));
    const missing = REQUIRED_DOCUMENTS.filter((type) => !types.has(type));
    if (missing.length) {
      throw new BadRequestException(`Missing documents: ${missing.join(', ')}.`);
    }

    const singleUseTypes = dto.documents
      .filter((document) => document.type !== 'OTHER')
      .map((document) => document.type);
    if (new Set(singleUseTypes).size !== singleUseTypes.length) {
      throw new BadRequestException('Each required or TIN/BIN document type can be submitted only once.');
    }

    const fileIds = dto.documents.map((d) => d.fileId);
    if (new Set(fileIds).size !== fileIds.length) {
      throw new BadRequestException('Each document needs its own file.');
    }

    // Only the seller's own finished, unexpired uploads that are not evidence.
    const now = new Date();
    const usable = await this.prisma.storedFile.count({
      where: {
        id: { in: fileIds },
        ownerUserId: userId,
        status: 'UPLOADED',
        expiresAt: { gt: now },
        document: null,
      },
    });
    if (usable !== fileIds.length) {
      throw new BadRequestException('One or more files cannot be used.');
    }

    return this.prisma.$transaction(async (tx) => {
      // The status condition stops double submission and resubmitting
      // an approved or suspended business.
      const moved = await tx.sellerProfile.updateMany({
        where: { userId, status: { in: ['DRAFT', 'REJECTED'] } },
        data: {
          status: 'PENDING_VERIFICATION',
          submittedAt: new Date(),
          rejectionReason: null,
        },
      });
      if (moved.count !== 1) {
        throw new ConflictException(
          'Verification cannot be submitted in the current state.',
        );
      }

      // Clear expiry atomically before attaching evidence. Cleanup marks
      // expired rows first, so an upload cannot be deleted during submission.
      const attached = await tx.storedFile.updateMany({
        where: {
          id: { in: fileIds },
          ownerUserId: userId,
          status: 'UPLOADED',
          expiresAt: { gt: now },
          document: null,
        },
        data: { expiresAt: null },
      });
      if (attached.count !== fileIds.length) {
        throw new BadRequestException('One or more files have expired or cannot be used.');
      }

      return tx.businessVerification.create({
        data: {
          sellerId: userId,
          tradeLicenceNo: dto.tradeLicenceNo,
          tinBin: dto.tinBin || null,
          registrationNo: dto.registrationNo || null,
          documents: {
            create: dto.documents.map((d) => ({
              fileId: d.fileId,
              type: d.type,
            })),
          },
        },
        select: { id: true, status: true, createdAt: true },
      });
    });
  }

  async latest(userId: string) {
    const verification = await this.prisma.businessVerification.findFirst({
      where: { sellerId: userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        reason: true,
        createdAt: true,
        decidedAt: true,
      },
    });
    if (!verification) {
      throw new NotFoundException('No verification has been submitted.');
    }
    return verification;
  }
}
