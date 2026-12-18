const DHAKA_OFFSET = '+06:00';

function partsForDhaka(date: Date) {
  if (!Number.isFinite(date.getTime())) throw new RangeError('Invalid date.');
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date).reduce<Record<string, string>>((parts, part) => {
    if (part.type !== 'literal') parts[part.type] = part.value;
    return parts;
  }, {});
}

/** Converts an instant to the wall-clock value expected by datetime-local in Bangladesh. */
export function toDhakaDateTimeLocal(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  const parts = partsForDhaka(date);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** Converts a datetime-local wall-clock value to UTC, always interpreting it as Asia/Dhaka. */
export function fromDhakaDateTimeLocal(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    throw new RangeError('Enter a valid Bangladesh date and time.');
  }
  const date = new Date(`${value}:00${DHAKA_OFFSET}`);
  if (!Number.isFinite(date.getTime()) || toDhakaDateTimeLocal(date) !== value) {
    throw new RangeError('Enter a valid Bangladesh date and time.');
  }
  return date.toISOString();
}

/** Formats persisted instants for display in Bangladesh time, independent of browser timezone. */
export function formatDhakaDateTime(value: Date | string, locale = 'en-BD'): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}
