export type OpeningHour = { dayOfWeek: number; opensAt: string | null; closesAt: string | null; isClosed: boolean };
export type ClosureWindow = { startsAt: Date | string; endsAt: Date | string };

function dhakaClock(now: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const weekday = parts.find((part) => part.type === 'weekday')?.value;
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return { day: days.indexOf(weekday ?? 'Sun'), minute: hour * 60 + minute };
}

function minutes(value: string) {
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
}

/** Evaluates weekly hours and temporary closures using Asia/Dhaka local time. */
export function branchIsOpen(hours: OpeningHour[], closures: ClosureWindow[], now = new Date()): boolean {
  if (closures.some((closure) => new Date(closure.startsAt) <= now && now < new Date(closure.endsAt))) return false;
  const local = dhakaClock(now);
  const today = hours.find((hour) => hour.dayOfWeek === local.day);
  if (today && !today.isClosed && today.opensAt && today.closesAt) {
    const start = minutes(today.opensAt);
    const end = minutes(today.closesAt);
    if (start === end) return true;
    if (end > start && local.minute >= start && local.minute < end) return true;
    if (end < start && local.minute >= start) return true;
  }

  // An overnight schedule from yesterday remains active after midnight,
  // even when today's schedule is closed or not configured.
  const previousDay = (local.day + 6) % 7;
  const previous = hours.find((hour) => hour.dayOfWeek === previousDay);
  return !!previous && !previous.isClosed && !!previous.opensAt && !!previous.closesAt
    && minutes(previous.closesAt) < minutes(previous.opensAt)
    && local.minute < minutes(previous.closesAt);
}
