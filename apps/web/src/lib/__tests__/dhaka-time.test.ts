import { describe, expect, it } from 'vitest';
import {
  formatDhakaDateTime,
  fromDhakaDateTimeLocal,
  toDhakaDateTimeLocal,
} from '../dhaka-time';

describe('Dhaka date and time helpers', () => {
  it('converts a UTC instant to Bangladesh wall-clock time', () => {
    expect(toDhakaDateTimeLocal('2026-12-18T10:00:00.000Z')).toBe('2026-12-18T16:00');
  });

  it('converts a datetime-local value to an ISO instant using UTC+06:00', () => {
    expect(fromDhakaDateTimeLocal('2026-12-18T16:15')).toBe('2026-12-18T10:15:00.000Z');
  });

  it('round-trips closure values independently of the browser timezone', () => {
    const input = '2026-12-18T23:45';
    expect(toDhakaDateTimeLocal(fromDhakaDateTimeLocal(input))).toBe(input);
  });

  it('rejects malformed and impossible date values', () => {
    expect(() => fromDhakaDateTimeLocal('not-a-date')).toThrow(RangeError);
    expect(() => fromDhakaDateTimeLocal('2026-02-30T12:00')).toThrow(RangeError);
  });

  it('formats persisted closure instants in Bangladesh time', () => {
    expect(formatDhakaDateTime('2026-12-18T10:00:00.000Z', 'en-GB')).toContain('18 Dec 2026');
  });
});
