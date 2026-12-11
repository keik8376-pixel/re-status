/**
 * 世界 tab: outside changes ordered by relevance to the user's route and top skills (docs/15 §3).
 * Only primary sources are shown (world.displayRule); the rest are counted, never displayed.
 */
import type { Routes, Taxonomy, World } from '../../data/schemas.ts';
import { appraise } from '../../domain/appraisal.ts';
import {
  filterWorld,
  rankWorld,
  shownWorldItems,
  type RankedWorldItem,
  type WorldFilter,
} from '../../domain/world.ts';
import type { AppState } from '../../lib/appState.ts';
import { shownAppraisal, skippedIn } from '../diagnosis/diagnosisModel.ts';
import type { Diagnosis, Quests } from '../../data/schemas.ts';

export interface WorldData {
  taxonomy: Taxonomy;
  diagnosis: Diagnosis;
  routes: Routes;
  quests: Quests;
  world: World;
}

export interface WorldCard {
  id: string;
  date: string;
  title: string;
  summary: string;
  impactLabel: string;
  /** One line on why it matters to the reader. */
  relation: string;
  sourceUrl: string;
  sourceName: string;
  checkedAt: string;
  note: string;
  /** 深い / ある / 薄い; null before the diagnosis (nothing to relate to yet). */
  relevance: string | null;
  /** Names of the user's skills this change touches (top skills first). */
  touches: string[];
}

export interface WorldModel {
  cards: WorldCard[];
  /** Primary-source items available to show (before the filter). */
  shownCount: number;
  /** Items not shown because their source is not primary yet. */
  pendingCount: number;
  /** The filter in effect ('relevant' needs a diagnosis; before it, everything is listed). */
  filter: WorldFilter;
  /** True when there is a route and top skills to measure relevance against. */
  personal: boolean;
}

function context(state: AppState, data: WorldData) {
  const shown = shownAppraisal(state);
  if (!shown) return { topSkillIds: [] as string[], routeSkillIds: [] as string[] };
  const a = appraise(shown.answers, data, skippedIn(shown));
  const routeId = state.chosenRouteId ?? a.routeFits[0]?.routeId ?? null;
  const route = data.routes.items.find((r) => r.id === routeId);
  return {
    topSkillIds: [...a.topSkillIds],
    routeSkillIds: route?.requiredSkills.map((s) => s.skillId) ?? [],
  };
}

const skillName = (taxonomy: Taxonomy, id: string) =>
  taxonomy.skills.find((s) => s.id === id)?.shortName ?? id;

function card(r: RankedWorldItem, data: WorldData, personal: boolean): WorldCard {
  const touched = [...new Set([...r.matchedTopSkillIds, ...r.matchedRouteSkillIds])];
  return {
    id: r.item.id,
    date: r.item.date,
    title: r.item.title,
    summary: r.item.summary,
    impactLabel: data.world.impactLabels[r.item.impact] ?? '',
    relation: r.item.relation,
    sourceUrl: r.item.sourceUrl,
    sourceName: r.item.sourceName,
    checkedAt: r.item.checkedAt,
    note: r.item.note,
    relevance: personal ? r.label : null,
    touches: touched.map((id) => skillName(data.taxonomy, id)),
  };
}

export function buildWorld(state: AppState, data: WorldData, filter: WorldFilter): WorldModel {
  const visible = shownWorldItems(data.world);
  const { topSkillIds, routeSkillIds } = context(state, data);
  const personal = topSkillIds.length > 0;
  // Before the diagnosis nothing can be "related", so every item is listed.
  const ranked = rankWorld(visible, topSkillIds, routeSkillIds);
  const effective: WorldFilter = !personal && filter === 'relevant' ? 'all' : filter;
  return {
    cards: filterWorld(ranked, effective).map((r) => card(r, data, personal)),
    shownCount: visible.items.length,
    pendingCount: data.world.items.length - visible.items.length,
    filter: effective,
    personal,
  };
}
