import {
  addDaysToISODate,
  daysBetweenISODates,
  formatShortDate,
  parseISODateParts,
} from '../dates';

describe('dates domain', () => {
  it('parses valid calendar dates and rejects invalid ones', () => {
    expect(parseISODateParts('2026-11-26')).toEqual({ year: 2026, month: 11, day: 26 });
    expect(parseISODateParts('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29 });
    expect(parseISODateParts('2026-02-29')).toBeNull();
    expect(parseISODateParts('2026-13-01')).toBeNull();
    expect(parseISODateParts('invalid')).toBeNull();
  });

  it('computes exact calendar day deltas across month boundaries', () => {
    expect(daysBetweenISODates('2026-11-26', '2026-11-26')).toBe(0);
    expect(daysBetweenISODates('2026-11-26', '2026-12-01')).toBe(5);
    expect(daysBetweenISODates('2026-11-26', '2026-11-24')).toBe(-2);
    expect(addDaysToISODate('2026-11-28', 4)).toBe('2026-12-02');
  });

  it('formats relative labels and short month-day labels', () => {
    expect(formatShortDate('2026-11-26', '2026-11-26')).toBe('Today');
    expect(formatShortDate('2026-11-25', '2026-11-26')).toBe('Yesterday');
    expect(formatShortDate('2026-11-27', '2026-11-26')).toBe('Tomorrow');
    expect(formatShortDate('2026-12-15', '2026-11-26')).toBe('Dec 15');
  });
});
