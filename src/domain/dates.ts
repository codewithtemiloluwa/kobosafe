const MS_PER_DAY = 86_400_000;

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function dateToISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayISODate(now: Date = new Date()): string {
  return dateToISODate(now);
}

/**
 * Parses a YYYY-MM-DD string into a local-midnight Date.
 * Uses UTC midnight internally only for exact calendar-day arithmetic.
 */
export function parseISODateParts(
  isoDate: string
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

function toUTCMidnightMs(isoDate: string): number | null {
  const parts = parseISODateParts(isoDate);
  if (!parts) {
    return null;
  }
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

export function addDaysToISODate(isoDate: string, days: number): string {
  const ms = toUTCMidnightMs(isoDate);
  if (ms === null) {
    return isoDate;
  }
  const next = new Date(ms + days * MS_PER_DAY);
  return `${next.getUTCFullYear()}-${pad2(next.getUTCMonth() + 1)}-${pad2(next.getUTCDate())}`;
}

export function getEndOfMonthISODate(now: Date = new Date()): string {
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return dateToISODate(end);
}

export function getFirstOfNextMonthISODate(now: Date = new Date()): string {
  const first = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return dateToISODate(first);
}

/**
 * Returns whole calendar days from `fromISO` to `toISO` (can be negative).
 */
export function daysBetweenISODates(fromISO: string, toISO: string): number {
  const fromMs = toUTCMidnightMs(fromISO);
  const toMs = toUTCMidnightMs(toISO);
  if (fromMs === null || toMs === null) {
    return 0;
  }
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

export function formatShortDate(isoDate: string, todayISO: string = getTodayISODate()): string {
  const parts = parseISODateParts(isoDate);
  if (!parts) {
    return isoDate;
  }
  const diff = daysBetweenISODates(todayISO, isoDate);
  if (diff === 0) {
    return 'Today';
  }
  if (diff === -1) {
    return 'Yesterday';
  }
  if (diff === 1) {
    return 'Tomorrow';
  }
  return `${SHORT_MONTHS[parts.month - 1]} ${parts.day}`;
}
