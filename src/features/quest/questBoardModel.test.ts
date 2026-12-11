// @vitest-environment node
import { diagnosis, gamification, quests, routes, taxonomy } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import { addDays } from '../../domain/date.ts';
import type { AppState } from '../../lib/appState.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { must } from '../../test/must.ts';
import { totalExp } from '../home/homeModel.ts';
import {
  buildBoard,
  clearQuest,
  dismissQuest,
  extendQuest,
  restoreQuest,
  setEvidence,
  setPlanStart,
  toggleQuestStep,
  undoClear,
  type QuestData,
} from './questBoardModel.ts';

const data: QuestData = { taxonomy, diagnosis, routes, quests, gamification };
const today = '2026-12-11';
const rules = quests.rules;
const sales = must(modelCases.cases.find((c) => c.id === 'sales'));
const chain = quests.chains.deepen;
const first = must(chain[0]);
const rest = must(quests.chains.common.find((q) => q.category === 'rest'));

function onDeepen(overrides: Partial<AppState> = {}): AppState {
  const s = defaultState();
  return {
    ...s,
    diagnosis: {
      answers: sales.answers,
      currentStep: 13,
      responses: {},
      completedAt: today,
      previous: null,
    },
    chosenRouteId: 'deepen',
    ...overrides,
  };
}
const board = (s: AppState, day = today) => must(buildBoard(s, data, day));

describe('board', () => {
  it('is empty before the diagnosis', () => {
    expect(buildBoard(defaultState(), data, today)).toBeNull();
  });

  it("shows the route's 8-quest chain plus the common quests, nearest due first", () => {
    const b = board(onDeepen());
    expect(b.chain.map((c) => c.quest.id)).toEqual(chain.map((q) => q.id));
    expect(b.chain).toHaveLength(8);
    expect(b.open).toHaveLength(chain.length + quests.chains.common.length);
    const dues = b.open.map((c) => c.due);
    expect(dues).toEqual([...dues].sort());
  });

  it('every card says what, by when (date and days left) and its EXP', () => {
    const c = must(board(onDeepen()).open.find((x) => x.quest.id === first.id));
    expect(c.due).toBe(addDays(today, first.dueInDays));
    expect(c.daysLeft).toBe(first.dueInDays);
    expect(c.exp).toBe(quests.horizons.find((h) => h.id === first.horizon)?.exp);
    expect(c.quest.doneWhen).not.toBe('');
    expect(c.phaseLabel).toBe(must(quests.phases[0]).label);
  });

  it('follows the best-fit route when none is chosen', () => {
    const b = board(onDeepen({ chosenRouteId: null }));
    expect(routes.items.map((r) => r.id)).toContain(b.routeId);
  });
});

describe('progress and clearing', () => {
  it('checking steps raises progress and starts the plan today', () => {
    let s = toggleQuestStep(onDeepen(), first.id, 0, today);
    s = toggleQuestStep(s, first.id, 1, today);
    expect(s.questPlanStart).toBe(today);
    const c = must(board(s).open.find((x) => x.quest.id === first.id));
    expect(c.progress).toBe(Math.round((2 / first.steps.length) * 100));
    expect(c.record.status).toBe('doing');
  });

  it('cannot clear without evidence; with evidence it clears and gives EXP', () => {
    const s = toggleQuestStep(onDeepen(), first.id, 0, today);
    expect(clearQuest(s, first, rules, today)).toEqual({ ok: false, reason: 'evidence-required' });
    const withEvidence = setEvidence(s, first.id, '『イシューからはじめよ』と使う3点のメモ', today);
    const result = clearQuest(withEvidence, first, rules, today);
    if (!result.ok) throw new Error('should clear');
    const b = board(result.state);
    expect(b.done.map((c) => c.quest.id)).toEqual([first.id]);
    expect(totalExp(result.state, data) - totalExp(withEvidence, data)).toBe(
      quests.horizons.find((h) => h.id === first.horizon)?.exp,
    );
  });

  it('a rest quest clears without evidence', () => {
    expect(clearQuest(onDeepen(), rest, rules, today).ok).toBe(true);
  });

  it('a clear can be taken back; steps and evidence stay', () => {
    let s = setEvidence(toggleQuestStep(onDeepen(), first.id, 0, today), first.id, 'メモ', today);
    const result = clearQuest(s, first, rules, today);
    if (!result.ok) throw new Error('should clear');
    s = undoClear(result.state, first.id, today);
    const record = must(s.questRecords[first.id]);
    expect(record).toEqual({ status: 'doing', checkedSteps: [0], evidence: 'メモ', dueShift: 0 });
  });
});

describe('no penalties: extend and set aside', () => {
  it('an overdue quest is flagged for review, and +30 days moves it forward without losing anything', () => {
    const later = addDays(today, first.dueInDays + 3);
    let s = toggleQuestStep(onDeepen(), first.id, 0, today);
    const before = must(board(s, later).open.find((x) => x.quest.id === first.id));
    expect(before.overdue).toBe(true);
    expect(before.daysLeft).toBe(-3);

    s = extendQuest(s, first.id, rules, later);
    const after = must(board(s, later).open.find((x) => x.quest.id === first.id));
    expect(after.overdue).toBe(false);
    expect(after.daysLeft).toBe(rules.extension.days - 3);
    expect(after.record.checkedSteps).toEqual([0]);
    expect(totalExp(s, data)).toBe(totalExp(onDeepen(), data));
  });

  it('a quest can be set aside and brought back with its progress', () => {
    let s = toggleQuestStep(onDeepen(), first.id, 0, today);
    s = dismissQuest(s, first.id, today);
    expect(board(s).dismissed.map((c) => c.quest.id)).toEqual([first.id]);
    expect(board(s).open.some((c) => c.quest.id === first.id)).toBe(false);
    s = restoreQuest(s, first.id, today);
    const back = must(board(s).open.find((c) => c.quest.id === first.id));
    expect(back.record.status).toBe('doing');
    expect(back.record.checkedSteps).toEqual([0]);
  });

  it('changing the plan start moves every due date', () => {
    const s = setPlanStart(onDeepen(), '2026-12-01');
    const c = must(board(s).open.find((x) => x.quest.id === first.id));
    expect(c.due).toBe(addDays('2026-12-01', first.dueInDays));
  });
});
