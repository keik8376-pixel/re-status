import { addDays, daysBetween, toIsoDate } from './date.ts';

describe('date helpers', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-11', 30)).toBe('2027-01-10');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-12-11', -11)).toBe('2026-11-30');
  });
  it('counts days between dates', () => {
    expect(daysBetween('2026-12-11', '2026-12-18')).toBe(7);
    expect(daysBetween('2026-12-18', '2026-12-11')).toBe(-7);
  });
  it('formats a local date', () => {
    expect(toIsoDate(new Date(2026, 11, 11, 23, 59))).toBe('2026-12-11');
  });
  it('rejects malformed dates', () => {
    expect(() => addDays('2026/12/11', 1)).toThrow();
  });
});
