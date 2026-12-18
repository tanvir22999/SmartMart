import { describe, expect, it, vi } from 'vitest';
import { ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { ListingsService } from './listings.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

function fixture(options: {
  images?: Array<{ id: string; isCover: boolean }>;
  uploadedFile?: { id: string } | null;
  locked?: boolean;
} = {}) {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue(options.locked === false ? [] : [{ id: 'listing-1' }]),
    listingMedia: {
      findMany: vi.fn().mockResolvedValue(options.images ?? []),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'media-1' }),
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      delete: vi.fn().mockResolvedValue({}),
    },
    storedFile: {
      findFirst: vi.fn().mockResolvedValue(options.uploadedFile === undefined ? { id: 'file-1' } : options.uploadedFile),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
  };
  const listing = {
    id: 'listing-1',
    sku: 'SM-1',
    title: 'Rice',
    description: null,
    condition: 'NEW',
    regularPrice: 100,
    salePrice: null,
    saleStarts: null,
    saleEnds: null,
    purchaseCost: null,
    warranty: null,
    returnDays: null,
    returnPolicy: null,
    isNegotiable: false,
    status: 'DRAFT',
    createdAt: new Date(),
    updatedAt: new Date(),
    variant: {
      id: 'variant-1',
      variantKey: 'default',
      attributes: {},
      product: { id: 'product-1', nameEn: 'Rice', nameBn: null, status: 'ACTIVE', categoryId: 'cat-1', attributes: {} },
    },
    inventories: [],
    media: [],
  };
  const prisma = {
    $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)),
    listing: { findFirst: vi.fn().mockResolvedValue(listing) },
  };
  return { service: new ListingsService(prisma as unknown as PrismaService), tx, prisma };
}

describe('ListingsService product media', () => {
  it('attaches an owned, uploaded, supported image and makes the first image the cover', async () => {
    const { service, tx, prisma } = fixture();
    await service.addImage('seller-1', 'listing-1', {
      fileId: 'file-1',
      altText: 'A bag of premium rice',
    });

    expect(tx.storedFile.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'file-1',
        ownerUserId: 'seller-1',
        status: 'UPLOADED',
        mime: { in: ['image/jpeg', 'image/png', 'image/webp'] },
        sizeBytes: { lte: 5 * 1024 * 1024 },
        document: null,
        avatarFor: null,
        listingMedia: null,
      }),
    }));
    expect(tx.storedFile.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: 'file-1', ownerUserId: 'seller-1', listingMedia: null }),
      data: { expiresAt: null },
    }));
    expect(tx.listingMedia.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        listingId: 'listing-1',
        fileId: 'file-1',
        type: 'IMAGE',
        altText: 'A bag of premium rice',
        sortOrder: 0,
        isCover: true,
      }),
    }));
    expect(tx.auditLog.create).toHaveBeenCalled();
    expect(prisma.listing.findFirst).toHaveBeenCalled();
  });

  it('rejects a ninth image before attaching another upload', async () => {
    const images = Array.from({ length: 8 }, (_, index) => ({ id: `media-${index}`, isCover: index === 0 }));
    const { service, tx } = fixture({ images });
    await expect(service.addImage('seller-1', 'listing-1', {
      fileId: 'file-9',
      altText: 'Ninth photo of the item',
    })).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(tx.storedFile.findFirst).not.toHaveBeenCalled();
    expect(tx.listingMedia.create).not.toHaveBeenCalled();
  });

  it('rejects an upload that belongs to another account or is already attached', async () => {
    const { service, tx } = fixture({ uploadedFile: null });
    await expect(service.addImage('seller-2', 'listing-1', {
      fileId: 'file-owned-by-seller-1',
      altText: 'A product photo from another user',
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.listingMedia.create).not.toHaveBeenCalled();
  });

  it('rejects attaching the same uploaded file to another listing', async () => {
    const { service, prisma } = fixture();
    prisma.$transaction.mockRejectedValueOnce({ code: 'P2002' });
    await expect(service.addImage('seller-1', 'listing-1', {
      fileId: 'already-attached',
      altText: 'A second attempt to reuse image',
    })).rejects.toBeInstanceOf(ConflictException);
  });

  it('requires a complete order of images owned by the listing and sets one cover', async () => {
    const { service, tx } = fixture({ images: [{ id: 'media-1', isCover: true }, { id: 'media-2', isCover: false }] });
    await service.reorderImages('seller-1', 'listing-1', {
      mediaIds: ['media-2', 'media-1'],
      coverMediaId: 'media-2',
    });
    expect(tx.listingMedia.updateMany).toHaveBeenCalledWith({
      where: { listingId: 'listing-1', type: 'IMAGE' },
      data: { isCover: false },
    });
    expect(tx.listingMedia.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'media-2' },
      data: { sortOrder: 0, isCover: true },
    });
    expect(tx.listingMedia.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'media-1' },
      data: { sortOrder: 1, isCover: false },
    });
  });

  it('rejects media IDs from another listing during reorder', async () => {
    const { service, tx } = fixture({ images: [{ id: 'media-1', isCover: true }] });
    await expect(service.reorderImages('seller-1', 'listing-1', {
      mediaIds: ['someone-elses-media'],
    })).rejects.toThrow('Send every image belonging to this listing exactly once.');
    expect(tx.listingMedia.update).not.toHaveBeenCalled();
  });

  it('accepts only HTTPS video URLs from YouTube or Vimeo', async () => {
    const { service, tx } = fixture();
    tx.listingMedia.findFirst.mockResolvedValue(null);
    await service.addVideoLink('seller-1', 'listing-1', {
      videoUrl: 'https://youtu.be/abc123',
      altText: 'A short product demonstration',
    });
    expect(tx.listingMedia.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        listingId: 'listing-1',
        type: 'VIDEO_LINK',
        videoUrl: 'https://youtu.be/abc123',
        isCover: false,
      }),
      select: { id: true },
    });
  });

  it('rejects insecure or unapproved video hosts', async () => {
    const { service, prisma } = fixture();
    await expect(service.addVideoLink('seller-1', 'listing-1', {
      videoUrl: 'http://youtube.com/watch?v=abc',
      altText: 'A short video about rice',
    })).rejects.toThrow('Video links must use HTTPS on YouTube or Vimeo.');
    await expect(service.addVideoLink('seller-1', 'listing-1', {
      videoUrl: 'https://youtube.com.attacker.example/watch?v=abc',
      altText: 'A short video about rice',
    })).rejects.toThrow('Video links must use HTTPS on YouTube or Vimeo.');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not allow a seller to add media to another seller\'s listing', async () => {
    const { service, tx } = fixture({ locked: false });
    await expect(service.addImage('seller-2', 'listing-1', {
      fileId: 'file-1',
      altText: 'A photo of the other seller product',
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.storedFile.findFirst).not.toHaveBeenCalled();
  });
});
