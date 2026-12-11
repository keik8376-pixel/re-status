// @vitest-environment node
import { diagnosis, quests, routes, taxonomy } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import type { World } from '../../data/schemas.ts';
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

/** A copy of the data where one item is marked as a primary source (for testing the display). */
function withPrimary(id: string, impact?: World['items'][number]['impact']): WorldData {
  return {
    ...data,
    world: {
      ...world,
      items: world.items.map((i) =>
        i.id === id ? { ...i, isPrimarySource: true, ...(impact ? { impact } : {}) } : i,
      ),
    },
  };
}

describe('world', () => {
  it('shows no item whose source is not primary (all three today), and counts them', () => {
    expect(world.items.every((i) => !i.isPrimarySource)).toBe(true);
    for (const s of [defaultState(), diagnosed]) {
      for (const f of ['relevant', 'all', 'buff'] as const) {
        const m = buildWorld(s, data, f);
        expect(m.cards).toEqual([]);
        expect(m.shownCount).toBe(0);
        expect(m.pendingCount).toBe(world.items.length);
      }
    }
  });

  it('a primary-source item is shown with how it relates to the user', () => {
    const item = must(world.items.find((i) => i.affectedSkillIds.includes('ai')));
    const m = buildWorld(diagnosed, withPrimary(item.id), 'all');
    expect(m.cards.map((c) => c.id)).toEqual([item.id]);
    expect(m.pendingCount).toBe(world.items.length - 1);
    const c = must(m.cards[0]);
    expect(c.sourceUrl).toBe(item.sourceUrl);
    expect(['深い', 'ある', '薄い']).toContain(c.relevance);
    for (const name of c.touches) {
      expect(taxonomy.skills.some((s) => s.shortName === name)).toBe(true);
    }
  });

  it('before the diagnosis, "related" lists everything (nothing to relate to yet)', () => {
    const item = must(world.items[0]);
    const m = buildWorld(defaultState(), withPrimary(item.id), 'relevant');
    expect(m.personal).toBe(false);
    expect(m.filter).toBe('all');
    expect(m.cards).toHaveLength(1);
  });

  it('the tailwind filter keeps positive items only', () => {
    const item = must(world.items[0]);
    expect(buildWorld(diagnosed, withPrimary(item.id, 'neutral'), 'buff').cards).toEqual([]);
    expect(buildWorld(diagnosed, withPrimary(item.id, 'positive'), 'buff').cards).toHaveLength(1);
  });

  it('during a re-appraisal, relevance follows the previous appraisal', () => {
    const item = must(world.items.find((i) => i.affectedSkillIds.includes('ai')));
    const d = withPrimary(item.id);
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
    expect(buildWorld(redoing, d, 'all')).toEqual(buildWorld(diagnosed, d, 'all'));
  });
});
