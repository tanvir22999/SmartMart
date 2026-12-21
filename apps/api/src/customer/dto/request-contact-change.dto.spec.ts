import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RequestContactChangeDto } from './request-contact-change.dto.js';

const errorsFor = async (phone: string) =>
  validate(plainToInstance(RequestContactChangeDto, { phone }));

describe('RequestContactChangeDto Bangladesh phone validation', () => {
  it.each(['01712345678', '+8801712345678', '01312345678', '01987654321'])(
    'accepts the valid number %s',
    async (phone) => {
      expect(await errorsFor(phone)).toHaveLength(0);
    },
  );

  it.each(['01212345678', '0171234567', '+88017123456789', '+88011712345678', 'abc', '\\+8801712345678'])(
    'rejects the invalid value %s',
    async (phone) => {
      const errors = await errorsFor(phone);
      expect(errors).toHaveLength(1);
      expect(errors[0]?.constraints?.matches).toBe('Enter a valid Bangladesh mobile number');
    },
  );
});
