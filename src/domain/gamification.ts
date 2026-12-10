/**
 * 冒険の記録: EXP, Lv, check-ins, streak, badges, HP.
 * Lv/EXP record how long the user has kept going; they are not an ability rating
 * (CLAUDE.md principle 3, gamification.levelNote). Nothing here ever decreases as a penalty.
 */
import type { Gamification } from '../data/schemas.ts';
import { daysBetween, type IsoDate } from './date.ts';
import { roundHalfUp } from './math.ts';

/** Unique, sorted check-in dates (a second check-in on the same day does not count). */
export function normalizeCheckins(dates: readonly IsoDate[]): IsoDate[] {
  return [...new Set(dates)].sort();
}

export function checkinExp(dates: readonly IsoDate[], g: Gamification): number {
  return normalizeCheckins(dates).length * g.checkinExpPerDay;
}

export interface LevelInfo {
  level: number;
  title: string;
  exp: number;
  /** EXP needed for the next level, or null at the top level. */
  nextThreshold: number | null;
  /** Progress from this level to the next, 0-100 (100 at the top level). */
  percentToNext: number;
}

export function levelFor(exp: number, g: Gamification): LevelInfo {
  const levels = [...g.levels].sort((a, b) => a.expThreshold - b.expThreshold);
  let index = 0;
  levels.forEach((l, i) => {
    if (exp >= l.expThreshold) index = i;
  });
  const current = levels[index];
  const next = levels[index + 1];
  if (!current) throw new Error('gamification.levels is empty');
  const percentToNext = next
    ? roundHalfUp(((exp - current.expThreshold) / (next.expThreshold - current.expThreshold)) * 100)
    : 100;
  return {
    level: current.level,
    title: current.title,
    exp,
    nextThreshold: next?.expThreshold ?? null,
    percentToNext,
  };
}

/**
 * Current streak in check-in days.
 * - Consecutive days extend the streak.
 * - One missed day (graceDays) is forgiven; the grace comes back after graceRecoveryDays
 *   consecutive check-ins, so alternate-day check-ins do not keep a streak going.
 * - The streak is still shown while today is within reach (no check-in yet today is fine).
 */
export function streak(dates: readonly IsoDate[], today: IsoDate, g: Gamification): number {
  const days = normalizeCheckins(dates).filter((d) => d <= today);
  const first = days[0];
  if (!first) return 0;
  const { graceDays, graceRecoveryDays } = g.streak;

  let run = 1;
  let graceAvailable = true;
  let consecutive = 1;
  let previous = first;
  for (const day of days.slice(1)) {
    const gap = daysBetween(previous, day);
    if (gap === 1) {
      run += 1;
      consecutive += 1;
      if (consecutive >= graceRecoveryDays) graceAvailable = true;
    } else if (gap <= 1 + graceDays && graceAvailable) {
      run += 1;
      graceAvailable = false;
      consecutive = 1;
    } else {
      run = 1;
      graceAvailable = true;
      consecutive = 1;
    }
    previous = day;
  }

  const sinceLast = daysBetween(previous, today);
  const reach = 1 + (graceAvailable ? graceDays : 0);
  return sinceLast <= reach ? run : 0;
}

/** This week's stamps: which of the 7 days ending today have a check-in. */
export function weekStamps(dates: readonly IsoDate[], today: IsoDate): boolean[] {
  const set = new Set(normalizeCheckins(dates));
  return Array.from({ length: 7 }, (_, i) => {
    const offset = i - 6;
    return [...set].some((d) => daysBetween(today, d) === offset);
  });
}

export type BadgeMetrics = Record<Gamification['badges'][number]['metric'], number>;

export function badges(metrics: BadgeMetrics, g: Gamification) {
  return g.badges.map((b) => ({ ...b, earned: metrics[b.metric] >= b.threshold }));
}

export function hpLabel(hp: number, g: Gamification): string {
  return g.hp.displayThresholds.find((t) => hp >= t.min)?.label ?? '';
}

/** Low HP: offer the rest quest first. Rest is a correct answer, not a failure (principle 4). */
export function prefersRest(hp: number, g: Gamification): boolean {
  return hp < g.hp.restPriorityBelow;
}
