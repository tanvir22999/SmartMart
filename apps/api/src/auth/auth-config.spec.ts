import { afterEach, describe, expect, it } from 'vitest';
import { getAuthTtls, getReuseGraceSeconds } from './auth-config.js';

const keys = ['JWT_ACCESS_TTL', 'JWT_REFRESH_TTL', 'REFRESH_REUSE_GRACE_SECONDS'];
const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));

afterEach(() => {
  for (const k of keys) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe('auth token lifetimes', () => {
  it('defaults to 15 minutes and 7 days', () => {
    delete process.env.JWT_ACCESS_TTL;
    delete process.env.JWT_REFRESH_TTL;
    expect(getAuthTtls()).toEqual({ accessSeconds: 900, refreshSeconds: 604800 });
  });

  it('reads whole seconds from the environment', () => {
    process.env.JWT_ACCESS_TTL = '120';
    process.env.JWT_REFRESH_TTL = '3600';
    expect(getAuthTtls()).toEqual({ accessSeconds: 120, refreshSeconds: 3600 });
  });

  it.each(['replace-with-access-token-ttl', '15m', '0', '-5', '1.5', '10'])(
    'rejects the invalid access lifetime %s',
    (value) => {
      process.env.JWT_ACCESS_TTL = value;
      expect(() => getAuthTtls()).toThrow(/JWT_ACCESS_TTL/);
    },
  );

  it('requires the refresh lifetime to outlast the access lifetime', () => {
    process.env.JWT_ACCESS_TTL = '3600';
    process.env.JWT_REFRESH_TTL = '3600';
    expect(() => getAuthTtls()).toThrow(/longer/);
  });

  it('bounds the reuse grace period', () => {
    delete process.env.REFRESH_REUSE_GRACE_SECONDS;
    expect(getReuseGraceSeconds()).toBe(10);
    process.env.REFRESH_REUSE_GRACE_SECONDS = '0';
    expect(getReuseGraceSeconds()).toBe(0);
    process.env.REFRESH_REUSE_GRACE_SECONDS = '600';
    expect(() => getReuseGraceSeconds()).toThrow(/REFRESH_REUSE_GRACE_SECONDS/);
  });
});
