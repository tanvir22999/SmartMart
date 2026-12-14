import { randomBytes } from 'node:crypto';

/** URL slug that keeps Bangla letters and vowel signs, with a random suffix. */
export function makeSlug(name: string): string {
  const base = Array.from(
    name
      .normalize('NFC')
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, ''),
  )
    .slice(0, 60)
    .join('')
    .replace(/-+$/g, '');

  return `${base || 'shop'}-${randomBytes(4).toString('hex')}`;
}
