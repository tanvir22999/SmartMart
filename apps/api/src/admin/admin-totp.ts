import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const PERIOD_SECONDS = 30;

export function encodeBase32(input: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of input) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

export function decodeBase32(input: string): Buffer {
  const normalized = input.toUpperCase().replace(/=+$/u, '').replace(/\s+/gu, '');
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const character of normalized) {
    const index = BASE32_ALPHABET.indexOf(character);
    if (index < 0) throw new Error('Invalid Base32 secret.');
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

export function totpAt(secret: string, unixSeconds: number): string {
  const key = decodeBase32(secret);
  const counter = Math.floor(unixSeconds / PERIOD_SECONDS);
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac('sha1', key).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

export function matchTotp(
  secret: string,
  code: string,
  now = Date.now(),
  lastAcceptedStep?: bigint | null,
): bigint | null {
  if (!/^\d{6}$/u.test(code)) return null;
  const currentStep = BigInt(Math.floor(now / 1000 / PERIOD_SECONDS));
  for (const offset of [-1n, 0n, 1n]) {
    const step = currentStep + offset;
    if (step < 0n || (lastAcceptedStep !== null && lastAcceptedStep !== undefined && step <= lastAcceptedStep)) continue;
    const expected = totpAt(secret, Number(step) * PERIOD_SECONDS);
    const a = Buffer.from(expected);
    const b = Buffer.from(code);
    if (a.length === b.length && timingSafeEqual(a, b)) return step;
  }
  return null;
}

function encryptionKey(): Buffer {
  const configured = process.env.ADMIN_MFA_ENCRYPTION_KEY;
  if (!configured || !/^[a-f0-9]{64}$/iu.test(configured)) {
    throw new Error('ADMIN_MFA_ENCRYPTION_KEY must be a 32-byte hexadecimal key.');
  }
  return Buffer.from(configured, 'hex');
}

function decodeCanonicalBase64Url(part: string): Buffer {
  if (!/^[A-Za-z0-9_-]+$/u.test(part)) {
    throw new Error('Stored admin MFA secret is malformed.');
  }
  const buf = Buffer.from(part, 'base64url');
  if (buf.toString('base64url') !== part) {
    throw new Error('Stored admin MFA secret is malformed.');
  }
  return buf;
}

export function encryptTotpSecret(secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, encrypted].map((part) => part.toString('base64url')).join('.');
}

export function decryptTotpSecret(value: string): string {
  const [ivText, tagText, encryptedText, extra] = value.split('.');
  if (!ivText || !tagText || !encryptedText || extra !== undefined) {
    throw new Error('Stored admin MFA secret is malformed.');
  }
  const iv = decodeCanonicalBase64Url(ivText);
  const tag = decodeCanonicalBase64Url(tagText);
  const encrypted = decodeCanonicalBase64Url(encryptedText);
  if (iv.length !== 12 || tag.length !== 16) {
    throw new Error('Stored admin MFA secret is malformed.');
  }
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

export function newTotpSecret(): string {
  return encodeBase32(randomBytes(20));
}