import { normalizePhone } from './phone.js';
import { makeSlug } from './slug.js';

describe('normalizePhone', () => {
  it('converts local and international forms to one value', () => {
    expect(normalizePhone(' 01712345678 ')).toBe('+8801712345678');
    expect(normalizePhone('+8801712345678')).toBe('+8801712345678');
  });
});

describe('makeSlug', () => {
  it('keeps Bangla letters and vowel signs', () => {
    expect(makeSlug('রহিম স্টোর')).toMatch(/^রহিম-স্টোর-[0-9a-f]{8}$/);
  });

  it('falls back when the name has no letters and stays within 80 characters', () => {
    expect(makeSlug('!!!')).toMatch(/^shop-[0-9a-f]{8}$/);
    expect(Array.from(makeSlug('a'.repeat(300))).length).toBeLessThanOrEqual(80);
  });
});
