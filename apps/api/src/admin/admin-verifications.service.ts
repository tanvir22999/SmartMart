import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UploadsService } from '../uploads/uploads.service.js';
import { VerificationDecisionDto } from './dto/verification-decision.dto.js';
import { VerificationQueueDto } from './dto/verification-queue.dto.js';

const outcomes = {
  APPROVE: 'APPROVED',
  REJECT: 'REJECTED',
  MORE_INFO: 'MORE_INFO',
} as const;

/** FR-ADM-007. */
@Injectable()
export class AdminVerificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
  ) {}

  async queue(query: VerificationQueueDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where = { status: query.status ?? 'PENDING' };

    const [items, total] = await Promise.all([
      this.prisma.businessVerification.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          status: true,
          createdAt: true,
          seller: { select: { businessName: true, nameFlagged: true } },
        },
      }),
      this.prisma.businessVerification.count({ where }),
    ]);

    return { items, page, pageSize, total };
  }

  async detail(id: string) {
    const verification = await this.prisma.businessVerification.findUnique({
      where: { id },
      include: {
        documents: { select: { id: true, type: true } },
        seller: {
          select: {
            userId: true,
            businessName: true,
            ownerName: true,
            businessEmail: true,
            businessPhone: true,
            nameFlagged: true,
            status: true,
            shops: { select: { name: true, branches: true } },
          },
        },
      },
    });
    if (!verification) throw new NotFoundException('Request not found.');
    return verification;
  }

  async documentLink(
    verificationId: string,
    documentId: string,
    adminId: string,
    ipAddress?: string,
  ) {
    const document = await this.prisma.verificationDocument.findFirst({
      where: { id: documentId, verificationId },
      select: { id: true, fileId: true },
    });
    if (!document) throw new NotFoundException('Document not found.');

    const link = await this.uploads.createLink(document.fileId, adminId, document.id);
    await this.prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: 'VERIFICATION_DOCUMENT_LINK_ISSUED',
        entityType: 'VerificationDocument',
        entityId: document.id,
        ipAddress,
      },
    });

    return link;
  }

  async decide(
    id: string,
    dto: VerificationDecisionDto,
    adminId: string,
    ipAddress?: string,
  ) {
    const status = outcomes[dto.decision];
    const reason = dto.decision === 'APPROVE' ? null : dto.reason;

    await this.prisma.$transaction(async (tx) => {
      const request = await tx.businessVerification.findUnique({
        where: { id },
        select: { sellerId: true },
      });
      if (!request) throw new NotFoundException('Request not found.');
      if (request.sellerId === adminId) {
        throw new ConflictException('You cannot review your own business.');
      }

      const now = new Date();
      const decided = await tx.businessVerification.updateMany({
        where: { id, status: 'PENDING' },
        data: { status, reason, reviewedById: adminId, decidedAt: now },
      });
      const seller = await tx.sellerProfile.updateMany({
        where: { userId: request.sellerId, status: 'PENDING_VERIFICATION' },
        data: {
          // "More information" lets the seller correct and resubmit.
          status: dto.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          reviewedAt: now,
          rejectionReason: reason,
        },
      });
      if (decided.count !== 1 || seller.count !== 1) {
        throw new ConflictException('This request was already decided.');
      }

      // Only approval makes the shop public.
      if (dto.decision === 'APPROVE') {
        await tx.shop.updateMany({
          where: { sellerId: request.sellerId, status: 'DRAFT' },
          data: { status: 'ACTIVE' },
        });
        await tx.shopBranch.updateMany({
          where: { shop: { sellerId: request.sellerId }, status: 'DRAFT' },
          data: { status: 'ACTIVE' },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: `VERIFICATION_${status}`,
          entityType: 'BusinessVerification',
          entityId: id,
          before: { status: 'PENDING' },
          after: { status, reason },
          ipAddress,
        },
      });
    });

    return { id, status };
  }
}
