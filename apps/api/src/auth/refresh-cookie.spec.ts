import { afterEach, describe, expect, it } from 'vitest';
import {
  accessLifetimeSeconds,
  refreshLifetimeMs,
  refreshLifetimeSeconds,
  refreshCookieOptions,
} from './refresh-cookie.js';

const originalAccessTtl = process.env.JWT_ACCESS_TTL;
const originalRefreshTtl = process.env.JWT_REFRESH_TTL;

afterEach(() => {
  if (originalAccessTtl === undefined) delete process.env.JWT_ACCESS_TTL;
  else process.env.JWT_ACCESS_TTL = originalAccessTtl;

  if (originalRefreshTtl === undefined) delete process.env.JWT_REFRESH_TTL;
  else process.env.JWT_REFRESH_TTL = originalRefreshTtl;
});

describe('authentication token lifetime configuration', () => {
  it('uses the SRS defaults of 15 minutes and 30 days', () => {
    delete process.env.JWT_ACCESS_TTL;
    delete process.env.JWT_REFRESH_TTL;

    expect(accessLifetimeSeconds()).toBe(15 * 60);
    expect(refreshLifetimeSeconds()).toBe(30 * 24 * 60 * 60);
    expect(refreshLifetimeMs()).toBe(30 * 24 * 60 * 60 * 1000);
  });

  it('uses an HttpOnly Lax cookie scoped to the site root so the /api/v1 proxy path receives it', () => {
    expect(refreshCookieOptions()).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });
  });

  it('uses valid positive integer environment overrides', () => {
    process.env.JWT_ACCESS_TTL = '600';
    process.env.JWT_REFRESH_TTL = '1209600';

    expect(accessLifetimeSeconds()).toBe(600);
    expect(refreshLifetimeSeconds()).toBe(1209600);
    expect(refreshLifetimeMs()).toBe(1209600 * 1000);
  });

  it('falls back safely for missing, placeholder, zero, or invalid TTL values', () => {
    process.env.JWT_ACCESS_TTL = 'replace-with-access-token-ttl';
    process.env.JWT_REFRESH_TTL = '0';

    expect(accessLifetimeSeconds()).toBe(15 * 60);
    expect(refreshLifetimeSeconds()).toBe(30 * 24 * 60 * 60);
  });
});

