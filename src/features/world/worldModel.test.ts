// @vitest-environment node
import { diagnosis, quests, routes, taxonomy } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import { world } from '../../data/world.ts';
import type { AppState } from '../../lib/appState.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { must } from '../../test/must.ts';
import { buildWorld, type WorldData } from './worldModel.ts';

const data: WorldData = { taxonomy, diagnosis, routes, quests, world };
const sales = must(modelCases.cases.find((c) => c.id === 'sales'));
const diagnosed: AppState = {
  ...defaultState(),
  diagnosis: {
    answers: sales.answers,
    currentStep: 13,
    responses: {},
    completedAt: '2026-12-11',
    previous: null,
  },
  chosenRouteId: 'multiply',
};

/** A copy of the data where some items are no longer confirmed as primary sources. */
function withSecondary(...ids: string[]): WorldData {
  return {
    ...data,
    world: {
      ...world,
      items: world.items.map((i) => (ids.includes(i.id) ? { ...i, isPrimarySource: false } : i)),
    },
  };
}

describe('world', () => {
  it('every item today is a checked primary source with a check date, and all are shown', () => {
    for (const i of world.items) {
      expect(i.isPrimarySource).toBe(true);
      expect(i.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(i.sourceName).not.toBe('');
      expect(i.relation).not.toBe('');
    }
    const m = buildWorld(defaultState(), data, 'all');
    expect(m.cards).toHaveLength(world.items.length);
    expect(m.pendingCount).toBe(0);
  });

  it('an item whose source is not primary is never shown, only counted', () => {
    const hidden = must(world.items[0]);
    const d = withSecondary(hidden.id);
    for (const s of [defaultState(), diagnosed]) {
      for (const f of ['relevant', 'all', 'buff'] as const) {
        const m = buildWorld(s, d, f);
        expect(m.cards.map((c) => c.id)).not.toContain(hidden.id);
        expect(m.pendingCount).toBe(1);
      }
    }
    const none = buildWorld(diagnosed, withSecondary(...world.items.map((i) => i.id)), 'all');
    expect(none.cards).toEqual([]);
    expect(none.shownCount).toBe(0);
    expect(none.pendingCount).toBe(world.items.length);
  });

  it('a card says how the item relates to the user, with its source and check date', () => {
    const item = must(world.items.find((i) => i.affectedSkillIds.includes('ai')));
    const c = must(buildWorld(diagnosed, data, 'all').cards.find((x) => x.id === item.id));
    expect(c.sourceUrl).toBe(item.sourceUrl);
    expect(c.sourceName).toBe(item.sourceName);
    expect(c.checkedAt).toBe(item.checkedAt);
    expect(c.relation).toBe(item.relation);
    expect(['深い', 'ある', '薄い']).toContain(c.relevance);
    for (const name of c.touches) {
      expect(taxonomy.skills.some((s) => s.shortName === name)).toBe(true);
    }
  });

  it('before the diagnosis, "related" lists everything and shows no relevance label', () => {
    const m = buildWorld(defaultState(), data, 'relevant');
    expect(m.personal).toBe(false);
    expect(m.filter).toBe('all');
    expect(m.cards).toHaveLength(world.items.length);
    for (const c of m.cards) expect(c.relevance).toBeNull();
  });

  it('the tailwind filter keeps positive items only', () => {
    const cards = buildWorld(diagnosed, data, 'buff').cards;
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) {
      expect(world.items.find((i) => i.id === c.id)?.impact).toBe('positive');
    }
  });

  it('during a re-appraisal, relevance follows the previous appraisal', () => {
    const redoing: AppState = {
      ...diagnosed,
      diagnosis: {
        ...diagnosed.diagnosis,
        answers: { ...sales.answers, tech: 'avoid', strengths: [] },
        completedAt: null,
        currentStep: 2,
        previous: { answers: sales.answers, responses: {}, completedAt: '2026-12-11' },
      },
    };
    expect(buildWorld(redoing, data, 'all')).toEqual(buildWorld(diagnosed, data, 'all'));
  });
});
