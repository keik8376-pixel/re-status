/**
 * クエスト掲示板 (docs/12, docs/15 §3): the chosen route's 8-quest chain plus the common quests,
 * by due date. Every quest says what to do, by when, and what counts as done.
 *
 * No penalties (principle 4): an overdue quest only shows that its date can be reviewed; it can be
 * extended (+30 days) or set aside at any time and brought back. Clearing needs evidence, except
 * for rest quests (principle 3); checking steps alone gives no EXP.
 */
import type { Quest, Quests, RouteId } from '../../data/schemas.ts';
import type { IsoDate } from '../../domain/date.ts';
import {
  clear,
  daysLeft,
  dismiss,
  dueDate,
  emptyRecord,
  extend,
  isOpen,
  progress,
  questsForRoute,
  requiresEvidence,
  restore,
  toggleStep,
  type QuestRecord,
} from '../../domain/quests.ts';
import type { AppState } from '../../lib/appState.ts';
import { activeRouteId, type HomeData } from '../home/homeModel.ts';
import type { EvolutionStatus, StageNumber } from '../../domain/evolution.ts';
import { roadEvolution, stepLine } from '../evolution/evolutionModel.ts';

export type QuestData = HomeData;

export interface QuestCard {
  quest: Quest;
  record: QuestRecord;
  due: IsoDate;
  daysLeft: number;
  overdue: boolean;
  progress: number;
  /** EXP given when cleared with evidence. */
  exp: number;
  categoryLabel: string;
  phaseLabel: string;
  needsEvidence: boolean;
  source: Quests['sources'][number] | null;
  /** The evolution stage this chain quest leads to (docs/21), null for common and own quests. */
  gateStage: StageNumber | null;
  /** "この一歩で進むもの": the gate count and skills one clear with evidence moves. */
  stepLine: string | null;
}

export interface BoardSection {
  key: 'stage1' | 'stage2' | 'stage3' | 'other';
  label: string;
  cards: QuestCard[];
}

export interface BoardModel {
  routeId: RouteId;
  routeName: string;
  planStart: IsoDate;
  /** False until the user records something: the plan then starts today. */
  planStarted: boolean;
  /** The route's chain in data order, for the 8 stamps. */
  chain: QuestCard[];
  /** Open quests (chain + common + own), nearest due first. */
  open: QuestCard[];
  /** The same open quests grouped by the evolution stage they lead to (empty groups left out). */
  sections: BoardSection[];
  /** Where the user stands on this road's evolution tree. */
  evolution: EvolutionStatus | null;
  done: QuestCard[];
  dismissed: QuestCard[];
}

const recordOf = (state: AppState, id: string): QuestRecord =>
  state.questRecords[id] ?? emptyRecord();

function card(
  quest: Quest,
  state: AppState,
  data: QuestData,
  planStart: IsoDate,
  today: IsoDate,
  status: EvolutionStatus | null,
) {
  const q = data.quests;
  const record = recordOf(state, quest.id);
  const days = daysLeft(quest, record, planStart, today);
  const totalDays = quest.dueInDays + record.dueShift;
  const phase =
    q.phases.find((p) => p.maxDays !== null && totalDays <= p.maxDays) ?? q.phases.at(-1);
  return {
    quest,
    record,
    due: dueDate(quest, record, planStart),
    daysLeft: days,
    overdue: isOpen(record) && days < 0,
    progress: progress(quest, record),
    exp: q.horizons.find((h) => h.id === quest.horizon)?.exp ?? 0,
    categoryLabel: q.categories.find((c) => c.id === quest.category)?.label ?? '',
    phaseLabel: phase?.label ?? '',
    needsEvidence: requiresEvidence(quest, q.rules),
    source: q.sources.find((s) => s.id === quest.sourceId) ?? null,
    gateStage: status?.gates.find((g) => g.questIds.includes(quest.id))?.stage ?? null,
    stepLine: record.status === 'done' ? null : stepLine(quest, status, state, data),
  } satisfies QuestCard;
}

/** Null before the diagnosis (there is no route to follow yet). */
export function buildBoard(state: AppState, data: QuestData, today: IsoDate): BoardModel | null {
  const routeId = activeRouteId(state, data);
  if (!routeId) return null;
  const planStart = state.questPlanStart ?? today;
  // The user's own quests (e.g. from the 図鑑) show whatever route they were made for.
  const own = state.customQuests;
  const quests = [...questsForRoute(routeId, data.quests), ...own];
  const status = roadEvolution(state, data, routeId);
  const cards = quests.map((q) => card(q, state, data, planStart, today, status));
  const byDue = (a: QuestCard, b: QuestCard) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0);
  const open = cards.filter((c) => isOpen(c.record)).sort(byDue);

  return {
    routeId,
    routeName: data.routes.items.find((r) => r.id === routeId)?.shortName ?? '',
    planStart,
    planStarted: state.questPlanStart !== null,
    chain: data.quests.chains[routeId].map((q) => card(q, state, data, planStart, today, status)),
    // Array.prototype.sort is stable, so equal dates keep the chain order.
    open,
    sections: sectionsOf(open, status),
    evolution: status,
    done: cards.filter((c) => c.record.status === 'done'),
    dismissed: cards.filter((c) => c.record.status === 'dismissed'),
  };
}

function sectionsOf(open: QuestCard[], status: EvolutionStatus | null): BoardSection[] {
  const sections: BoardSection[] = [1, 2, 3].map((stage) => ({
    key: `stage${stage}` as BoardSection['key'],
    label: status?.gates[stage - 1]?.pathLabel ?? '',
    cards: open.filter((c) => c.gateStage === stage),
  }));
  sections.push({
    key: 'other',
    label: '休養・ふりかえり・自分のクエスト',
    cards: open.filter((c) => c.gateStage === null),
  });
  return sections.filter((s) => s.cards.length > 0);
}

// ---------- actions ----------

/** Applies a change to one quest record; the plan starts on the first thing recorded. */
function updateRecord(
  state: AppState,
  questId: string,
  today: IsoDate,
  change: (record: QuestRecord) => QuestRecord,
): AppState {
  return {
    ...state,
    questPlanStart: state.questPlanStart ?? today,
    questRecords: { ...state.questRecords, [questId]: change(recordOf(state, questId)) },
  };
}

export const toggleQuestStep = (state: AppState, questId: string, index: number, today: IsoDate) =>
  updateRecord(state, questId, today, (r) => toggleStep(r, index));

export const setEvidence = (state: AppState, questId: string, text: string, today: IsoDate) =>
  updateRecord(state, questId, today, (r) => ({ ...r, evidence: text }));

/** +30 days, no penalty. */
export const extendQuest = (
  state: AppState,
  questId: string,
  rules: Quests['rules'],
  today: IsoDate,
) => updateRecord(state, questId, today, (r) => extend(r, rules));

export const dismissQuest = (state: AppState, questId: string, today: IsoDate) =>
  updateRecord(state, questId, today, dismiss);

export const restoreQuest = (state: AppState, questId: string, today: IsoDate) =>
  updateRecord(state, questId, today, restore);

export type ClearOutcome =
  { ok: true; state: AppState } | { ok: false; reason: 'evidence-required' };

export function clearQuest(
  state: AppState,
  quest: Quest,
  rules: Quests['rules'],
  today: IsoDate,
): ClearOutcome {
  const result = clear(quest, recordOf(state, quest.id), rules, today);
  if (!result.ok) return result;
  return { ok: true, state: updateRecord(state, quest.id, today, () => result.record) };
}

/** Takes back a clear made by mistake; steps and evidence stay. */
export function undoClear(state: AppState, questId: string, today: IsoDate): AppState {
  return updateRecord(state, questId, today, (r) => {
    const next: QuestRecord = { ...r, status: r.checkedSteps.length > 0 ? 'doing' : 'todo' };
    delete next.completedAt;
    return next;
  });
}

/** Moves every due date with the plan (dates are relative to the plan start). */
export function setPlanStart(state: AppState, date: IsoDate): AppState {
  return state.questPlanStart === date ? state : { ...state, questPlanStart: date };
}
