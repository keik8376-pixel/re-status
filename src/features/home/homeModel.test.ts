// @vitest-environment node
import { diagnosis, gamification, quests, routes, taxonomy } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import type { AppState } from '../../lib/appState.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { appraise } from '../../domain/appraisal.ts';
import { must } from '../../test/must.ts';
import {
  buildHomeModel,
  checkIn,
  completeStep,
  setHp,
  totalExp,
  type HomeData,
} from './homeModel.ts';

const data: HomeData = { taxonomy, diagnosis, routes, quests, gamification };
const today = '2026-12-11';
const sales = must(
  modelCases.cases.find((c) => c.id === 'sales'),
  'sales model case',
);

function diagnosed(overrides: Partial<AppState> = {}): AppState {
  const s = defaultState();
  return {
    ...s,
    diagnosis: {
      answers: sales.answers,
      currentStep: 13,
      responses: {},
      completedAt: '2026-12-10',
      previous: null,
    },
    hp: 60,
    ...overrides,
  };
}

describe('before the diagnosis', () => {
  it('asks for the diagnosis and shows no quest', () => {
    const m = buildHomeModel(defaultState(), data, today);
    expect(m.needsDiagnosis).toBe(true);
    expect(m.routeId).toBeNull();
    expect(m.today).toBeNull();
    expect(m.level.level).toBe(1);
  });
});

describe('after the diagnosis', () => {
  it('follows the best-fitting route when none is chosen', () => {
    const m = buildHomeModel(diagnosed(), data, today);
    expect(m.routeId).toBe(appraise(sales.answers, data).routeFits[0]?.routeId);
    expect(m.today?.quest.routeId).toBe(m.routeId);
  });

  it('follows the chosen route (the user can change direction any time)', () => {
    const m = buildHomeModel(diagnosed({ chosenRouteId: 'sustain' }), data, today);
    expect(m.today?.quest.routeId === 'sustain' || m.today?.quest.routeId === null).toBe(true);
  });

  it('shows one quest with its next step, plus a different quest for tomorrow', () => {
    const m = buildHomeModel(diagnosed(), data, today);
    expect(m.today?.nextStep?.index).toBe(0);
    expect(m.today?.nextStep?.text).toBe(m.today?.quest.steps[0]);
    expect(m.tomorrowTitle).not.toBeNull();
    expect(m.tomorrowTitle).not.toBe(m.today?.quest.title);
  });

  it('moves to the next step after one is completed', () => {
    const s0 = diagnosed();
    const first = buildHomeModel(s0, data, today).today;
    const s1 = completeStep(s0, must(first).quest.id, 0, today);
    const m = buildHomeModel(s1, data, today);
    expect(m.today?.quest.id).toBe(first?.quest.id);
    expect(m.today?.nextStep?.index).toBe(1);
    expect(s1.questPlanStart).toBe(today);
  });

  it('offers the rest quest first when HP is low (rest is a correct answer)', () => {
    const m = buildHomeModel(diagnosed({ hp: 30 }), data, today);
    expect(m.today?.quest.category).toBe('rest');
    expect(m.today?.isRestForLowHp).toBe(true);
  });
});

describe('adventure record', () => {
  it('check-in adds EXP once per day', () => {
    const s1 = checkIn(defaultState(), today);
    expect(checkIn(s1, today)).toBe(s1);
    expect(totalExp(s1, data)).toBe(gamification.checkinExpPerDay);
    const m = buildHomeModel(s1, data, today);
    expect(m.checkedInToday).toBe(true);
    expect(m.streakDays).toBe(1);
    expect(m.stamps[6]).toBe(true);
  });

  it('HP choice updates the label', () => {
    const s = setHp(defaultState(), 30);
    expect(buildHomeModel(s, data, today).hp.label).toBe('つかれた');
    expect(setHp(s, 30)).toBe(s);
  });

  it('a cleared quest only counts EXP with evidence', () => {
    const quest = must(quests.chains.deepen[0]);
    const without = diagnosed({
      questRecords: { [quest.id]: { status: 'done', checkedSteps: [], evidence: '', dueShift: 0 } },
    });
    const withEvidence = diagnosed({
      questRecords: {
        [quest.id]: { status: 'done', checkedSteps: [], evidence: 'メモ', dueShift: 0 },
      },
    });
    expect(totalExp(without, data)).toBe(0);
    expect(totalExp(withEvidence, data)).toBeGreaterThan(0);
  });
});
