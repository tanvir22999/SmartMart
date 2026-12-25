import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ListingsService, SERIALIZATION_ATTEMPTS } from './listings.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const failure = (code: string) => Object.assign(new Error(code), { code });
const dto = { fileId: '11111111-1111-4111-8111-111111111111', altText: 'Front of the product' };

describe('ListingsService.addImage serialization retry', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function build(transaction: ReturnType<typeof vi.fn>) {
    const service = new ListingsService({ $transaction: transaction } as unknown as PrismaService);
    const view = vi.spyOn(service, 'view').mockResolvedValue({ id: 'listing-1' } as never);
    return { service, view };
  }

  it('does not retry a successful attach', async () => {
    const tx = vi.fn().mockResolvedValue(undefined);
    const { service, view } = build(tx);
    await service.addImage('seller-1', 'listing-1', dto);
    expect(tx).toHaveBeenCalledTimes(1);
    expect(view).toHaveBeenCalledTimes(1);
  });

  it('retries a serialization abort and then succeeds', async () => {
    const tx = vi.fn().mockRejectedValueOnce(failure('P2034')).mockResolvedValue(undefined);
    const { service } = build(tx);
    const result = service.addImage('seller-1', 'listing-1', dto);
    await vi.runAllTimersAsync();
    await expect(result).resolves.toBeDefined();
    expect(tx).toHaveBeenCalledTimes(2);
  });

  it('answers 409 after the bounded number of attempts', async () => {
    const tx = vi.fn().mockRejectedValue(failure('P2034'));
    const { service, view } = build(tx);
    const result = service.addImage('seller-1', 'listing-1', dto);
    const assertion = expect(result).rejects.toBeInstanceOf(ConflictException);
    await vi.runAllTimersAsync();
    await assertion;
    expect(tx).toHaveBeenCalledTimes(SERIALIZATION_ATTEMPTS);
    expect(view).not.toHaveBeenCalled();
  });

  it('never retries a unique violation and keeps its image message', async () => {
    const tx = vi.fn().mockRejectedValue(failure('P2002'));
    const { service } = build(tx);
    await expect(service.addImage('seller-1', 'listing-1', dto)).rejects.toThrow(
      'This image is already attached to a listing.',
    );
    expect(tx).toHaveBeenCalledTimes(1);
  });

  it('never retries or rewrites application errors', async () => {
    const notFound = new NotFoundException('Listing not found.');
    const tx = vi.fn().mockRejectedValue(notFound);
    const { service } = build(tx);
    await expect(service.addImage('seller-1', 'listing-1', dto)).rejects.toBe(notFound);
    expect(tx).toHaveBeenCalledTimes(1);
  });

  it('never retries or rewrites an unexpected non-Prisma error', async () => {
    const unexpected = new Error('unexpected database adapter failure');
    const tx = vi.fn().mockRejectedValue(unexpected);
    const { service } = build(tx);
    await expect(service.addImage('seller-1', 'listing-1', dto)).rejects.toBe(unexpected);
    expect(tx).toHaveBeenCalledTimes(1);
  });
});
