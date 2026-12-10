// @vitest-environment node
import { gamification as g } from '../data/index.ts';
import {
  badges,
  checkinExp,
  hpLabel,
  levelFor,
  normalizeCheckins,
  prefersRest,
  streak,
  weekStamps,
} from './gamification.ts';

describe('check-ins', () => {
  it('count once per day', () => {
    expect(normalizeCheckins(['2026-12-11', '2026-12-10', '2026-12-11'])).toEqual([
      '2026-12-10',
      '2026-12-11',
    ]);
    expect(checkinExp(['2026-12-11', '2026-12-11'], g)).toBe(g.checkinExpPerDay);
  });
});

describe('levels are a record of continuing, not a rating', () => {
  it('starts at level 1 with 0 EXP', () => {
    expect(levelFor(0, g)).toMatchObject({ level: 1, nextThreshold: 30, percentToNext: 0 });
  });
  it('moves up at each threshold', () => {
    expect(levelFor(30, g).level).toBe(2);
    expect(levelFor(29, g).level).toBe(1);
    expect(levelFor(55, g)).toMatchObject({ level: 2, nextThreshold: 80, percentToNext: 50 });
  });
  it('tops out at the last level', () => {
    expect(levelFor(99999, g)).toMatchObject({
      level: 10,
      nextThreshold: null,
      percentToNext: 100,
    });
  });
  it('the data says so explicitly', () => {
    expect(g.levelNote).toMatch(/格付けではない/);
  });
});

describe('streak (forgiving, never a penalty)', () => {
  it('counts consecutive days', () => {
    expect(streak(['2026-12-09', '2026-12-10', '2026-12-11'], '2026-12-11', g)).toBe(3);
  });
  it('is kept when today has no check-in yet', () => {
    expect(streak(['2026-12-09', '2026-12-10'], '2026-12-11', g)).toBe(2);
  });
  it('forgives one rest day', () => {
    expect(streak(['2026-12-08', '2026-12-09', '2026-12-11'], '2026-12-11', g)).toBe(3);
  });
  it('does not keep counting alternate-day check-ins', () => {
    expect(streak(['2026-12-05', '2026-12-07', '2026-12-09', '2026-12-11'], '2026-12-11', g)).toBe(
      2,
    );
  });
  it('restores the grace after six consecutive days', () => {
    const days = [
      '2026-12-01',
      '2026-12-03', // grace used
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08', // 6 in a row → grace back
      '2026-12-10', // grace used again
    ];
    expect(streak(days, '2026-12-10', g)).toBe(days.length);
  });
  it('a long break starts a new streak rather than erasing past check-ins', () => {
    const dates = ['2026-11-01', '2026-11-02', '2026-12-11'];
    expect(streak(dates, '2026-12-11', g)).toBe(1);
    expect(checkinExp(dates, g)).toBe(3 * g.checkinExpPerDay);
  });
  it('is 0 with no check-ins or after the reach has passed', () => {
    expect(streak([], '2026-12-11', g)).toBe(0);
    expect(streak(['2026-12-01'], '2026-12-11', g)).toBe(0);
  });
});

describe('week stamps', () => {
  it('marks the last 7 days ending today', () => {
    expect(weekStamps(['2026-12-05', '2026-12-11', '2026-12-04'], '2026-12-11')).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
      true,
    ]);
  });
});

describe('badges', () => {
  it('are earned at their thresholds', () => {
    const result = badges(
      { checkinTotal: 1, streak: 3, clearedCount: 0, chosenRoute: 1, savedCount: 2 },
      g,
    );
    const earned = result.filter((b) => b.earned).map((b) => b.metric);
    expect(earned).toEqual(['checkinTotal', 'streak', 'chosenRoute']);
  });
});

describe('HP', () => {
  it.each([
    [90, '絶好調'],
    [75, '絶好調'],
    [60, 'ふつう'],
    [45, 'ふつう'],
    [30, 'つかれた'],
  ])('%i → %s', (hp, label) => expect(hpLabel(hp, g)).toBe(label));

  it('offers rest first below the threshold', () => {
    expect(prefersRest(30, g)).toBe(true);
    expect(prefersRest(60, g)).toBe(false);
  });
});
