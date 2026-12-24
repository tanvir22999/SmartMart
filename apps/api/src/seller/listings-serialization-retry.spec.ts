import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictException } from '@nestjs/common';
import { ListingsService, SERIALIZATION_ATTEMPTS } from './listings.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const writeConflict = () => Object.assign(new Error('write conflict'), { code: 'P2034' });

describe('ListingsService serializable retry', () => {
  let service: ListingsService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = new ListingsService({} as PrismaService);
  });
  afterEach(() => vi.useRealTimers());

  const run = <T>(work: () => Promise<T>) => service['run'](work);

  it('returns the first successful result without retrying', async () => {
    const work = vi.fn().mockResolvedValue('ok');
    await expect(run(work)).resolves.toBe('ok');
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('retries a serialization failure and succeeds', async () => {
    const work = vi.fn().mockRejectedValueOnce(writeConflict()).mockResolvedValue('ok');
    const result = run(work);
    await vi.runAllTimersAsync();
    await expect(result).resolves.toBe('ok');
    expect(work).toHaveBeenCalledTimes(2);
  });

  it('gives up after the bounded number of attempts with a 409', async () => {
    const work = vi.fn().mockRejectedValue(writeConflict());
    const result = run(work);
    const assertion = expect(result).rejects.toBeInstanceOf(ConflictException);
    await vi.runAllTimersAsync();
    await assertion;
    expect(work).toHaveBeenCalledTimes(SERIALIZATION_ATTEMPTS);
  });

  it('does not retry a unique-constraint conflict and maps it to 409', async () => {
    const work = vi.fn().mockRejectedValue(Object.assign(new Error('dup'), { code: 'P2002', meta: { target: ['sku'] } }));
    await expect(run(work)).rejects.toThrow('This SKU is already used in your shop.');
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('does not retry or swallow other errors', async () => {
    const boom = new Error('boom');
    const work = vi.fn().mockRejectedValue(boom);
    await expect(run(work)).rejects.toBe(boom);
    expect(work).toHaveBeenCalledTimes(1);
  });
});
