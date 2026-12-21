import { describe, expect, it } from 'vitest';
import { variantKeyOf } from './listings.service.js';

describe('FR-SEL-006 listing variant identity', () => {
  it('creates the same variant key regardless of attribute insertion order', () => {
    expect(variantKeyOf({ storage: '128GB', color: 'Black' }))
      .toBe(variantKeyOf({ color: 'Black', storage: '128GB' }));
  });

  it('normalizes attribute values case-insensitively while preserving attribute keys', () => {
    expect(variantKeyOf({ color: 'Midnight Blue', storage: '128GB' }))
      .toBe('color=midnight blue|storage=128gb');
  });

  it('uses the default key for a product with no variant attributes', () => {
    expect(variantKeyOf({})).toBe('default');
  });
});
