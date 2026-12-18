import { branchIsOpen, type OpeningHour } from './branch-hours.js';

const weekly = (opensAt: string, closesAt: string): OpeningHour[] =>
  Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, opensAt, closesAt, isClosed: false }));

describe('branchIsOpen (FR-CUS-017)', () => {
  it('uses Asia/Dhaka local time for weekly hours', () => {
    const hours = weekly('09:00', '18:00');
    expect(branchIsOpen(hours, [], new Date('2026-12-20T03:30:00.000Z'))).toBe(true); // Sunday 09:30
    expect(branchIsOpen(hours, [], new Date('2026-12-20T12:30:00.000Z'))).toBe(false); // Sunday 18:30
  });

  it('treats the closing boundary as closed', () => {
    expect(branchIsOpen(weekly('09:00', '18:00'), [], new Date('2026-12-20T12:00:00.000Z'))).toBe(false);
  });

  it('honours temporary closure windows', () => {
    const now = new Date('2026-12-20T03:30:00.000Z');
    expect(branchIsOpen(weekly('00:00', '23:59'), [{ startsAt: new Date(now.getTime() - 1000), endsAt: new Date(now.getTime() + 1000) }], now)).toBe(false);
  });

  it('supports overnight hours that continue after midnight', () => {
    const hours = weekly('09:00', '18:00');
    hours[6] = { dayOfWeek: 6, opensAt: '22:00', closesAt: '02:00', isClosed: false };
    hours[0] = { dayOfWeek: 0, opensAt: null, closesAt: null, isClosed: true };
    expect(branchIsOpen(hours, [], new Date('2026-12-19T19:00:00.000Z'))).toBe(true); // Sunday 01:00
  });

  it('returns closed when the current weekday has no schedule', () => {
    expect(branchIsOpen([], [], new Date('2026-12-20T03:30:00.000Z'))).toBe(false);
  });
});
