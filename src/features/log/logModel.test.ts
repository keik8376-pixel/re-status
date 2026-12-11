// @vitest-environment node
import { diagnosis, evolution, gamification, quests, routes, taxonomy } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import type { AppState } from '../../lib/appState.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { must } from '../../test/must.ts';
import { adventureLog, weeklyReview, type LogData } from './logModel.ts';

const data: LogData = { taxonomy, diagnosis, routes, quests, gamification };
const sales = must(modelCases.cases.find((c) => c.id === 'sales'));
const chain = quests.chains.multiply;
const q = (i: number) => must(chain[i]);

function onMultiply(records: AppState['questRecords'] = {}, checkins: string[] = []): AppState {
  return {
    ...defaultState(),
    diagnosis: {
      answers: sales.answers,
      currentStep: 13,
      responses: {},
      completedAt: '2026-12-01',
      previous: null,
    },
    chosenRouteId: 'multiply',
    chapterHistory: [
      {
        date: '2026-12-01',
        lifeStage: 'building',
        values: ['income'],
        goal: 'multiply',
        chosenRouteId: 'multiply',
        note: '掛け合わせを試す',
      },
    ],
    questPlanStart: '2026-12-01',
    questRecords: records,
    checkins,
  };
}
const done = (date: string, evidence = '記録') => ({
  status: 'done' as const,
  checkedSteps: [],
  evidence,
  dueShift: 0,
  completedAt: date,
});

describe('adventure log', () => {
  it('is empty before anything is recorded', () => {
    expect(adventureLog(defaultState(), data)).toEqual([]);
  });

  it('lists clears with their evidence, chapters, titles, level-ups and evolution by date, newest first', () => {
    const state = onMultiply(
      {
        [q(0).id]: done('2026-12-03', '試した記録'),
        [q(1).id]: done('2026-12-05', '講座の修了証'),
      },
      ['2026-12-03', '2026-12-04', '2026-12-05'],
    );
    const log = adventureLog(state, data);
    const dates = log.map((e) => e.date);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(log.find((e) => e.kind === 'clear' && e.title === q(0).title)?.detail).toBe(
      '試した記録',
    );
    expect(log.find((e) => e.kind === 'chapter')).toMatchObject({
      date: '2026-12-01',
      detail: '掛け合わせを試す',
    });
    expect(log.find((e) => e.title === 'はじめの一歩')?.date).toBe('2026-12-03');
    expect(log.find((e) => e.title === '3日の炎')?.date).toBe('2026-12-05');
    expect(log.find((e) => e.title === '初クエスト')?.date).toBe('2026-12-03');
    expect(log.find((e) => e.title === '道を定めし者')?.date).toBe('2026-12-01');
    // the second clear reaches 第1進化 (2 of 3 quests on its path) for this case
    const evo = log.find((e) => e.kind === 'evolution');
    expect(evo?.date).toBe('2026-12-05');
    expect(evo?.title).toContain(evolution.routes.multiply.stages[0].nameEn);
    expect(log.some((e) => e.kind === 'level')).toBe(true);
  });

  it('never dates a title that has no dated record (saved recommendations)', () => {
    const state = { ...onMultiply(), savedRecommendationIds: ['a', 'b', 'c'] };
    expect(adventureLog(state, data).some((e) => e.title === '図鑑の蒐集家')).toBe(false);
  });

  it('marks a clear without evidence as not counted, and rest as recorded only', () => {
    const rest = must(quests.chains.common.find((x) => x.category === 'rest'));
    const state = onMultiply({
      [q(0).id]: done('2026-12-03', ''),
      [rest.id]: done('2026-12-04', ''),
    });
    const log = adventureLog(state, data);
    expect(log.find((e) => e.title === q(0).title)?.detail).toMatch(/証拠なし/);
    expect(log.find((e) => e.title === rest.title)?.detail).toBe('休養（記録のみ）');
  });
});

describe('weekly review', () => {
  it('counts the last 7 days only, with the skills evidence raised this week', () => {
    const state = onMultiply(
      { [q(0).id]: done('2026-12-01'), [q(1).id]: done('2026-12-10', '講座の修了証') },
      ['2026-12-01', '2026-12-09', '2026-12-10'],
    );
    const r = weeklyReview(state, data, '2026-12-11');
    expect(r.from).toBe('2026-12-05');
    expect(r.clears).toBe(1);
    expect(r.evidence).toBe(1);
    expect(r.checkinDays).toBe(2);
    expect(r.exp).toBeGreaterThan(0);
    // q(1) raises its skills; each rose by the monthly gain at most
    expect(r.skills.length).toBeGreaterThan(0);
    for (const s of r.skills) {
      expect(q(1).skillIds).toContain(s.skillId);
      expect(s.to - s.from).toBe(evolution.growth.gainByHorizon[q(1).horizon]);
    }
    expect(r.moments.map((m) => m.kind)).toContain('evolution');
  });

  it('a quiet week has nothing counted and no penalty', () => {
    const r = weeklyReview(onMultiply(), data, '2026-12-11');
    expect(r).toMatchObject({
      clears: 0,
      evidence: 0,
      checkinDays: 0,
      exp: 0,
      skills: [],
      moments: [],
    });
  });
});
