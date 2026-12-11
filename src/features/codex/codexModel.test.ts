// @vitest-environment node
import { catalog } from '../../data/catalog.ts';
import { diagnosis, gamification, quests, routes, taxonomy } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import { addDays } from '../../domain/date.ts';
import { dueDate, emptyRecord } from '../../domain/quests.ts';
import type { AppState } from '../../lib/appState.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { must } from '../../test/must.ts';
import { buildBoard } from '../quest/questBoardModel.ts';
import {
  addAsQuest,
  buildBadges,
  buildCodex,
  questIdFor,
  recommendationContext,
  resultPicks,
  toggleSaved,
  type CodexData,
} from './codexModel.ts';

const data: CodexData = { taxonomy, diagnosis, routes, quests, catalog, gamification };
const today = '2026-12-11';
const sales = must(modelCases.cases.find((c) => c.id === 'sales'));

function diagnosed(overrides: Partial<AppState> = {}): AppState {
  return {
    ...defaultState(),
    diagnosis: {
      answers: sales.answers,
      currentStep: 13,
      responses: {},
      completedAt: today,
      previous: null,
    },
    hp: 60,
    ...overrides,
  };
}

describe('codex', () => {
  it('is empty before the diagnosis', () => {
    expect(buildCodex(defaultState(), data)).toBeNull();
  });

  it('lists every catalog item once, with the top 5 picks and one reason line each', () => {
    const m = must(buildCodex(diagnosed(), data));
    expect(m.all).toHaveLength(catalog.items.length);
    expect(new Set(m.all.map((c) => c.item.id)).size).toBe(catalog.items.length);
    expect(m.topPicks).toHaveLength(5);
    for (const c of m.all) expect(c.reason.text).not.toBe('');
  });

  it('uses the current HP, not the one answered in the diagnosis', () => {
    expect(recommendationContext(diagnosed({ hp: 30 }), data).answers.energy).toBe(30);
    const tired = must(buildCodex(diagnosed({ hp: 30 }), data));
    const lightTop = must(tired.topPicks.find((c) => !c.item.heavy));
    expect(lightTop.reason.type).toBe('hp');
  });

  it('the diagnosis result shows a book, a credential and a community', () => {
    expect(resultPicks(diagnosed(), data).map((c) => c.item.kind)).toEqual([
      'book',
      'credential',
      'community',
    ]);
  });
});

describe('saving and turning into a quest', () => {
  const item = must(catalog.items[0]);

  it('saving toggles', () => {
    const s = toggleSaved(diagnosed(), item.id);
    expect(must(buildCodex(s, data)).all.find((c) => c.item.id === item.id)?.saved).toBe(true);
    expect(toggleSaved(s, item.id).savedRecommendationIds).toEqual([]);
  });

  it('a quest made from an item is due counting from today, even with an old plan start', () => {
    const s = addAsQuest(diagnosed({ questPlanStart: '2026-10-01' }), item, data, today);
    const quest = must(s.customQuests.find((q) => q.id === questIdFor(item)));
    const days = must(catalog.questConversion.dueByKind[item.kind]).dueInDays;
    expect(dueDate(quest, emptyRecord(), '2026-10-01')).toBe(addDays(today, days));
  });

  it('adding twice does nothing, and the quest shows on the board whatever its route', () => {
    const offRoute = must(catalog.items.find((i) => !i.routeIds.includes('sustain')));
    let s = addAsQuest(diagnosed({ chosenRouteId: 'sustain' }), offRoute, data, today);
    expect(addAsQuest(s, offRoute, data, today)).toBe(s);
    s = { ...s };
    const board = must(buildBoard(s, data, today));
    expect(board.open.some((c) => c.quest.id === questIdFor(offRoute))).toBe(true);
    expect(must(buildCodex(s, data)).all.find((c) => c.item.id === offRoute.id)?.inQuests).toBe(
      true,
    );
  });
});

describe('titles', () => {
  it('are earned from the records', () => {
    const s = diagnosed({
      checkins: ['2026-12-09', '2026-12-10', '2026-12-11'],
      chosenRouteId: 'deepen',
      savedRecommendationIds: ['a', 'b', 'c'],
      questRecords: {
        'deepen-7': { status: 'done', checkedSteps: [0], evidence: 'メモ', dueShift: 0 },
      },
    });
    const earned = buildBadges(s, data, today)
      .filter((b) => b.earned)
      .map((b) => b.metric);
    expect(earned.sort()).toEqual(
      ['checkinTotal', 'streak', 'clearedCount', 'chosenRoute', 'savedCount'].sort(),
    );
    expect(buildBadges(defaultState(), data, today).every((b) => !b.earned)).toBe(true);
  });
});

describe('top picks spread their reason types', () => {
  it('every model case: card 1 keeps its own line, and a repeated type has no close unused alternative', async () => {
    const { reasonCandidates, reasonLine, SPREAD_CLOSE_POINTS } = await import('./reasonCopy.ts');
    for (const mc of modelCases.cases) {
      const s = diagnosed({
        diagnosis: {
          answers: mc.answers,
          currentStep: 13,
          responses: {},
          completedAt: today,
          previous: null,
        },
      });
      const ctx = recommendationContext(s, data);
      const m = must(buildCodex(s, data));
      const ranked = new Map(
        (await import('../../domain/recommendations.ts'))
          .rankCatalog(catalog, ctx)
          .map((r) => [r.item.id, r]),
      );
      const first = must(m.topPicks[0]);
      expect(first.reason).toEqual(
        reasonLine(first.item, must(ranked.get(first.item.id)).allReasons, ctx.answers, data),
      );
      const shown = new Set([first.reason.type]);
      for (const c of m.topPicks.slice(1)) {
        if (shown.has(c.reason.type) && c.reason.type !== 'hp') {
          const alts = reasonCandidates(
            c.item,
            must(ranked.get(c.item.id)).allReasons,
            ctx.answers,
            data,
          ).filter(
            (a) =>
              !shown.has(a.type) &&
              a.points > 0 &&
              a.points >= c.reason.points - SPREAD_CLOSE_POINTS,
          );
          expect(alts).toEqual([]);
        }
        shown.add(c.reason.type);
        // The list shows the same line as the card.
        expect(m.all.find((x) => x.item.id === c.item.id)?.reason).toEqual(c.reason);
      }
    }
  });
});
