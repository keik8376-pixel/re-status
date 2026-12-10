/**
 * Calendar-date helpers on ISO strings (YYYY-MM-DD). Calculations use UTC so the result
 * does not depend on the device time zone; "today" is always passed in by the caller.
 */
const DAY_MS = 24 * 60 * 60 * 1000;

export type IsoDate = string;

function toUtc(date: IsoDate): number {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) throw new Error(`Invalid ISO date: ${date}`);
  return Date.UTC(y, m - 1, d);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return new Date(toUtc(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** Local calendar date of a Date object, for the UI layer to produce "today". */
export function toIsoDate(date: Date): IsoDate {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
