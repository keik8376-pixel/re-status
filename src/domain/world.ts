/** 世界情勢: relevance to the user's chosen route and top skills (data/world.json relevance). */
import type { World } from '../data/schemas.ts';

type WorldItem = World['items'][number];

export interface RankedWorldItem {
  item: WorldItem;
  score: number;
  label: string;
  matchedTopSkillIds: string[];
  matchedRouteSkillIds: string[];
}

/** Items users may see: primary sources only (world.displayRule). */
export function shownWorldItems(world: World): World {
  return { ...world, items: world.items.filter((i) => i.isPrimarySource) };
}

export function rankWorld(
  world: World,
  topSkillIds: readonly string[],
  routeSkillIds: readonly string[],
): RankedWorldItem[] {
  const r = world.relevance;
  return world.items
    .map((item) => {
      const matchedTopSkillIds = item.affectedSkillIds.filter((s) => topSkillIds.includes(s));
      const matchedRouteSkillIds = item.affectedSkillIds.filter((s) => routeSkillIds.includes(s));
      const score =
        matchedTopSkillIds.length * r.topSkillWeight +
        matchedRouteSkillIds.length * r.routeSkillWeight;
      const label = r.labels.find((l) => score >= l.min)?.label ?? '';
      return { item, score, label, matchedTopSkillIds, matchedRouteSkillIds };
    })
    .sort(
      (a, b) =>
        b.score - a.score || (a.item.date < b.item.date ? 1 : a.item.date > b.item.date ? -1 : 0),
    );
}

export type WorldFilter = 'relevant' | 'all' | 'buff';

export function filterWorld(
  ranked: readonly RankedWorldItem[],
  filter: WorldFilter,
): RankedWorldItem[] {
  switch (filter) {
    case 'relevant':
      return ranked.filter((r) => r.score >= 1);
    case 'buff':
      return ranked.filter((r) => r.item.impact === 'positive');
    case 'all':
      return [...ranked];
  }
}
