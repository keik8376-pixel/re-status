// @vitest-environment node
import { world } from '../data/index.ts';
import { filterWorld, rankWorld } from './world.ts';

describe('world relevance', () => {
  it('scores top-skill matches ×2 and route-skill matches ×3', () => {
    const ranked = rankWorld(world, ['ai', 'data', 'english'], ['expertise', 'ai', 'data']);
    const wef = ranked.find((r) => r.item.id === 'w-2026-12-10-wef');
    // affects ai, data, numbers → top: ai, data (2×2) + route: ai, data (2×3) = 10
    expect(wef?.score).toBe(10);
    expect(wef?.label).toBe('深い');
    // affects expertise, data, ai → top: data, ai (2×2) + route: expertise, data, ai (3×3) = 13
    expect(ranked.find((r) => r.item.id === 'w-2026-12-10-1')?.score).toBe(13);
    expect(ranked.map((r) => r.item.id)).toEqual([
      'w-2026-12-10-1',
      'w-2026-12-10-wef',
      'w-2026-12-10-esco',
    ]);
  });

  it('labels unrelated items as 薄い and filters them out of the relevant view', () => {
    const ranked = rankWorld(world, [], []);
    expect(ranked.every((r) => r.score === 0 && r.label === '薄い')).toBe(true);
    expect(filterWorld(ranked, 'relevant')).toHaveLength(0);
    expect(filterWorld(ranked, 'all')).toHaveLength(world.items.length);
  });

  it('the buff filter keeps positive items only', () => {
    const ranked = rankWorld(world, [], []);
    for (const r of filterWorld(ranked, 'buff')) expect(r.item.impact).toBe('positive');
  });
});
