import { describe, expect, it } from 'vitest';
import { validate } from 'class-validator';
import { RequestContactChangeDto } from './request-contact-change.dto.js';

describe('RequestContactChangeDto Bangladesh phone validation', () => {
  const valid = ['01712345678', '01312345678', '+8801712345678', '+8801912345678'];
  const invalid = ['01112345678', '0171234567', '12345678901'];

  it.each(valid)('accepts %s', async (phone) => {
    const errors = await validate(Object.assign(new RequestContactChangeDto(), { phone }));
    expect(errors).toHaveLength(0);
  });

  it.each(invalid)('rejects %s', async (phone) => {
    const errors = await validate(Object.assign(new RequestContactChangeDto(), { phone }));
    expect(errors.some((error) => error.property === 'phone')).toBe(true);
  });
});
