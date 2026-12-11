/**
 * 図鑑 tab: recommendations (具体名カタログ, docs/13) and the title collection (称号).
 * Ranking comes from src/domain/recommendations.ts (no revenue condition, catalog.meta.affiliate);
 * the one-line reason from ./reasonCopy.ts (docs/19). Saving and turning an item into a quest are
 * the user's own records, kept on the device.
 */
import type {
  Catalog,
  CatalogItem,
  Diagnosis,
  Gamification,
  Quests,
  Routes,
  Taxonomy,
} from '../../data/schemas.ts';
import { appraise, priorities } from '../../domain/appraisal.ts';
import { daysBetween, type IsoDate } from '../../domain/date.ts';
import { badges, normalizeCheckins, streak } from '../../domain/gamification.ts';
import {
  diagnosisPicks,
  libraryTopPicks,
  questFromItem,
  rankCatalog,
  type RankedItem,
  type RecommendationContext,
} from '../../domain/recommendations.ts';
import type { AppState } from '../../lib/appState.ts';
import { shownAppraisal, skippedCount, skippedIn } from '../diagnosis/diagnosisModel.ts';
import { reasonLine, spreadLines, type ReasonLine } from './reasonCopy.ts';

export interface CodexData {
  taxonomy: Taxonomy;
  diagnosis: Diagnosis;
  routes: Routes;
  quests: Quests;
  catalog: Catalog;
  gamification: Gamification;
}

export interface CodexItem {
  item: CatalogItem;
  kindLabel: string;
  reason: ReasonLine;
  saved: boolean;
  /** True once turned into a quest. */
  inQuests: boolean;
}

export interface CodexModel {
  /** 図鑑のTOP5 (each kind's best + the best remaining). */
  topPicks: CodexItem[];
  /** Every item, best first. */
  all: CodexItem[];
}

/**
 * Ranking context. The current HP (home) replaces the HP answered in the diagnosis, so heavy items
 * move back while the user is tired now (docs/19 §4).
 */
export function recommendationContext(state: AppState, data: CodexData): RecommendationContext {
  const shown = shownAppraisal(state);
  const answers = { ...(shown?.answers ?? state.diagnosis.answers), energy: state.hp };
  const a = appraise(answers, data, shown ? skippedIn(shown) : skippedCount(state));
  return {
    answers,
    userSkills: a.userSkills,
    routeFits: a.routeFits,
    topSkillIds: a.topSkillIds,
    priorities: priorities(a.userSkills, data),
    chosenRouteId: state.chosenRouteId,
    routes: data.routes,
  };
}

const toLineInput = (r: RankedItem) => ({ item: r.item, reasons: r.allReasons });

export const questIdFor = (item: CatalogItem) => `rec-${item.id}`;

function view(
  r: RankedItem,
  state: AppState,
  ctx: RecommendationContext,
  data: CodexData,
  reason: ReasonLine = reasonLine(r.item, r.allReasons, ctx.answers, data),
): CodexItem {
  return {
    item: r.item,
    kindLabel: data.catalog.kinds.find((k) => k.id === r.item.kind)?.label ?? '',
    reason,
    saved: state.savedRecommendationIds.includes(r.item.id),
    inQuests: state.customQuests.some((q) => q.id === questIdFor(r.item)),
  };
}

/** Null before the diagnosis: there is nothing to rank against yet. */
export function buildCodex(state: AppState, data: CodexData): CodexModel | null {
  if (!shownAppraisal(state)) return null;
  const ctx = recommendationContext(state, data);
  const ranked = rankCatalog(data.catalog, ctx);
  const top = libraryTopPicks(ranked, data.catalog);
  const lines = spreadLines(top.map(toLineInput), ctx.answers, data);
  // The list repeats a top item with the same line as its card.
  const lineOf = new Map(top.map((r, i) => [r.item.id, lines[i]]));
  return {
    topPicks: top.map((r, i) => view(r, state, ctx, data, lines[i])),
    all: ranked.map((r) => view(r, state, ctx, data, lineOf.get(r.item.id))),
  };
}

/** The three shown on the diagnosis result (best book, credential, community). */
export function resultPicks(state: AppState, data: CodexData): CodexItem[] {
  const ctx = recommendationContext(state, data);
  const picks = diagnosisPicks(rankCatalog(data.catalog, ctx));
  const lines = spreadLines(picks.map(toLineInput), ctx.answers, data);
  return picks.map((r, i) => view(r, state, ctx, data, lines[i]));
}

// ---------- actions ----------

export function toggleSaved(state: AppState, itemId: string): AppState {
  const saved = state.savedRecommendationIds;
  return {
    ...state,
    savedRecommendationIds: saved.includes(itemId)
      ? saved.filter((id) => id !== itemId)
      : [...saved, itemId],
  };
}

/**
 * Adds the item to the quest board. Its deadline counts from today (not from the plan start),
 * so a quest added later is not already overdue. Adding twice does nothing.
 */
export function addAsQuest(
  state: AppState,
  item: CatalogItem,
  data: Pick<CodexData, 'catalog'>,
  today: IsoDate,
): AppState {
  if (state.customQuests.some((q) => q.id === questIdFor(item))) return state;
  const planStart = state.questPlanStart ?? today;
  const quest = questFromItem(item, state.chosenRouteId, data.catalog);
  const dueInDays = Math.max(1, daysBetween(planStart, today) + quest.dueInDays);
  return {
    ...state,
    questPlanStart: planStart,
    customQuests: [...state.customQuests, { ...quest, dueInDays }],
  };
}

// ---------- 称号 ----------

export function buildBadges(
  state: AppState,
  data: Pick<CodexData, 'gamification'>,
  today: IsoDate,
) {
  const g = data.gamification;
  return badges(
    {
      checkinTotal: normalizeCheckins(state.checkins).length,
      streak: streak(state.checkins, today, g),
      clearedCount: Object.values(state.questRecords).filter((r) => r.status === 'done').length,
      chosenRoute: state.chosenRouteId ? 1 : 0,
      savedCount: state.savedRecommendationIds.length,
    },
    g,
  );
}
