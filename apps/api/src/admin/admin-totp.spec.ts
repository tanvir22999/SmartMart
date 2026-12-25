import { afterEach, describe, expect, it } from 'vitest';
import {
  decryptTotpSecret,
  encodeBase32,
  encryptTotpSecret,
  matchTotp,
  newTotpSecret,
  totpAt,
} from './admin-totp.js';

const originalKey = process.env.ADMIN_MFA_ENCRYPTION_KEY;

afterEach(() => {
  if (originalKey === undefined) delete process.env.ADMIN_MFA_ENCRYPTION_KEY;
  else process.env.ADMIN_MFA_ENCRYPTION_KEY = originalKey;
});

describe('administrator TOTP primitives', () => {
  it('encodes a random secret as Base32 without padding', () => {
    expect(encodeBase32(Buffer.from('foobar'))).toBe('MZXW6YTBOI');
    expect(newTotpSecret()).toMatch(/^[A-Z2-7]{32}$/u);
  });

  it('verifies a six-digit TOTP within a one-step clock window', () => {
    const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
    const now = 1_700_000_000_000;
    const step = Math.floor(now / 1000 / 30);
    const code = totpAt(secret, step * 30);
    expect(matchTotp(secret, code, now, BigInt(step - 1))).toBe(BigInt(step));
    expect(matchTotp(secret, code, now, BigInt(step))).toBeNull();
    expect(matchTotp(secret, '123', now)).toBeNull();
  });

  it('encrypts TOTP secrets with authenticated AES-GCM and decrypts them', () => {
    process.env.ADMIN_MFA_ENCRYPTION_KEY = 'a'.repeat(64);
    const secret = newTotpSecret();
    const encrypted = encryptTotpSecret(secret);
    expect(encrypted).not.toContain(secret);
    expect(decryptTotpSecret(encrypted)).toBe(secret);
    expect(() => decryptTotpSecret(`${encrypted.slice(0, -1)}x`)).toThrow();
  });

  it('refuses to encrypt secrets when the server key is missing or malformed', () => {
    delete process.env.ADMIN_MFA_ENCRYPTION_KEY;
    expect(() => encryptTotpSecret(newTotpSecret())).toThrow(/ADMIN_MFA_ENCRYPTION_KEY/u);
    process.env.ADMIN_MFA_ENCRYPTION_KEY = 'short';
    expect(() => encryptTotpSecret(newTotpSecret())).toThrow(/ADMIN_MFA_ENCRYPTION_KEY/u);
  });
});
