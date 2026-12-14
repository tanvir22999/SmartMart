import { ServiceUnavailableException } from '@nestjs/common';
import { vi } from 'vitest';
import { AppService } from './app.service.js';
import { PrismaService } from './prisma/prisma.service.js';

describe('AppService database health', () => {
  it('does not expose database error details', async () => {
    const prisma = {
      $queryRaw: vi
        .fn()
        .mockRejectedValue(new Error('password authentication failed for user x')),
    };
    const service = new AppService(prisma as unknown as PrismaService);
    vi.spyOn(service['logger'], 'error').mockImplementation(() => {});

    const failure = await service.checkDatabase().catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ServiceUnavailableException);
    expect(
      (failure as ServiceUnavailableException).getResponse(),
    ).toEqual({ status: 'error' });
  });
});
