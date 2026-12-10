// @vitest-environment node
import { quests } from '../data/index.ts';
import type { Quest } from '../data/schemas.ts';
import {
  clear,
  daysLeft,
  dismiss,
  dueDate,
  emptyRecord,
  extend,
  horizonForDueDays,
  isOverdue,
  nextActions,
  nextStep,
  progress,
  questExp,
  questsForRoute,
  restore,
  routeQuestProgress,
  toggleStep,
} from './quests.ts';

const rules = quests.rules;
const first = (list: Quest[]): Quest => {
  const q = list[0];
  if (!q) throw new Error('empty chain');
  return q;
};
const weekly = first(quests.chains.deepen); // dueInDays 7, 4 steps
const rest = first(quests.chains.common.filter((q) => q.category === 'rest'));
const start = '2026-12-11';

describe('deadline', () => {
  it('is plan start + dueInDays + extensions', () => {
    expect(dueDate(weekly, emptyRecord(), start)).toBe('2026-12-18');
    expect(dueDate(weekly, extend(emptyRecord(), rules), start)).toBe('2027-01-17');
  });

  it('reports days left and overdue without penalty', () => {
    expect(daysLeft(weekly, emptyRecord(), start, '2026-12-15')).toBe(3);
    expect(isOverdue(weekly, emptyRecord(), start, '2026-12-19')).toBe(true);
    // Extending clears the overdue state; nothing else changes.
    const extended = extend(emptyRecord(), rules);
    expect(isOverdue(weekly, extended, start, '2026-12-19')).toBe(false);
    expect(extended.status).toBe('todo');
  });

  it('a cleared or dismissed quest is never overdue', () => {
    expect(isOverdue(weekly, { ...emptyRecord(), status: 'done' }, start, '2027-06-01')).toBe(
      false,
    );
    expect(isOverdue(weekly, dismiss(emptyRecord()), start, '2027-06-01')).toBe(false);
  });
});

describe('progress and next step', () => {
  it('follows checked steps and becomes doing', () => {
    let r = toggleStep(emptyRecord(), 0);
    expect(r.status).toBe('doing');
    expect(progress(weekly, r)).toBe(25);
    expect(nextStep(weekly, r)).toBe(weekly.steps[1]);
    r = toggleStep(r, 0);
    expect(r.status).toBe('todo');
    expect(progress(weekly, r)).toBe(0);
  });

  it('is 100 once cleared, and next step is null when all steps are checked', () => {
    const all = weekly.steps.reduce((r, _, i) => toggleStep(r, i), emptyRecord());
    expect(progress(weekly, all)).toBe(100);
    expect(nextStep(weekly, all)).toBeNull();
    expect(progress(weekly, { ...emptyRecord(), status: 'done' })).toBe(100);
  });

  it('ignores out-of-range step indexes', () => {
    expect(progress(weekly, { ...emptyRecord(), checkedSteps: [99] })).toBe(0);
  });
});

describe('clear condition and EXP (principle 3)', () => {
  it('requires evidence for normal quests', () => {
    const result = clear(weekly, emptyRecord(), rules, start);
    expect(result).toEqual({ ok: false, reason: 'evidence-required' });
    const blank = clear(weekly, { ...emptyRecord(), evidence: '   ' }, rules, start);
    expect(blank.ok).toBe(false);
  });

  it('clears with evidence and awards the horizon EXP', () => {
    const result = clear(weekly, { ...emptyRecord(), evidence: '使う3点メモ' }, rules, start);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.record).toMatchObject({ status: 'done', completedAt: start });
    const exp = quests.horizons.find((h) => h.id === weekly.horizon)?.exp;
    expect(questExp(weekly, result.record, quests)).toBe(exp);
  });

  it('a rest quest clears without evidence and still earns EXP', () => {
    const result = clear(rest, emptyRecord(), rules, start);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(questExp(rest, result.record, quests)).toBeGreaterThan(0);
  });

  it('a done record without evidence earns no EXP (e.g. tampered storage)', () => {
    expect(questExp(weekly, { ...emptyRecord(), status: 'done' }, quests)).toBe(0);
  });
});

describe('dismiss and restore', () => {
  it('dismissing is reversible and keeps checked steps', () => {
    const doing = toggleStep(emptyRecord(), 1);
    const back = restore(dismiss(doing));
    expect(back.status).toBe('doing');
    expect(back.checkedSteps).toEqual([1]);
  });
});

describe('next actions and route progress', () => {
  const chain = questsForRoute('deepen', quests);

  it('includes the common quests with the route chain', () => {
    expect(chain).toHaveLength(quests.chains.deepen.length + quests.chains.common.length);
  });

  it('lists open quests by nearest due date, at most the configured number', () => {
    const items = chain.map((quest) => ({ quest, record: emptyRecord() }));
    const next = nextActions(items, start, rules);
    expect(next).toHaveLength(rules.routeProgress.nextActionsMax);
    const dues = next.map((n) => dueDate(n.quest, n.record, start));
    expect([...dues].sort()).toEqual(dues);
  });

  it('skips cleared and dismissed quests', () => {
    const items = chain.map((quest, i) => ({
      quest,
      record:
        i < 2
          ? { ...emptyRecord(), status: 'done' as const }
          : i === 2
            ? dismiss(emptyRecord())
            : emptyRecord(),
    }));
    const ids = nextActions(items, start, rules).map((n) => n.quest.id);
    for (const i of [0, 1, 2]) expect(ids).not.toContain(chain[i]?.id);
  });

  it('averages progress and counts cleared quests', () => {
    const items = [
      { quest: weekly, record: { ...emptyRecord(), status: 'done' as const } },
      { quest: weekly, record: emptyRecord() },
    ];
    expect(routeQuestProgress(items)).toEqual({ percent: 50, cleared: 1 });
    expect(routeQuestProgress([])).toEqual({ percent: 0, cleared: 0 });
  });
});

describe('custom quest horizon', () => {
  it.each([
    [7, 'weekly'],
    [30, 'monthly'],
    [90, 'quarterly90'],
    [180, 'quarterly90'],
    [365, 'boss'],
  ])('%i days → %s', (days, horizon) => {
    expect(horizonForDueDays(days, rules)).toBe(horizon);
  });
});
