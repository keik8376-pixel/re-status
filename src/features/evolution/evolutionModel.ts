/**
 * The evolution tree as screens see it (docs/21): skill values after evidence growth, and where
 * the user stands on a road. Shared by the map, the quest board and the other screens so every
 * screen shows the same skill values.
 */
import { evolution, taxonomy } from '../../data/index.ts';
import type {
  Diagnosis,
  Quest,
  Evolution,
  Quests,
  RouteId,
  Routes,
  Taxonomy,
} from '../../data/schemas.ts';
import { appraise, type Appraisal, type EvidenceGrowth } from '../../domain/appraisal.ts';
import {
  evolutionOf,
  growthOf,
  stepEffect,
  type EvolutionStatus,
  type Gate,
} from '../../domain/evolution.ts';
import { emptyRecord, type QuestWithRecord } from '../../domain/quests.ts';
import type { AppState } from '../../lib/appState.ts';
import { shownAppraisal, skippedCount, skippedIn } from '../diagnosis/diagnosisModel.ts';

export interface EvolutionData {
  taxonomy: Taxonomy;
  diagnosis: Diagnosis;
  routes: Routes;
  quests: Quests;
}

export { evolution };
export type { Evolution };

/** Every quest the user can have records for (all chains, common, and their own). */
export function questItems(state: AppState, quests: Quests): QuestWithRecord[] {
  return [...Object.values(quests.chains).flat(), ...state.customQuests].map((quest) => ({
    quest,
    record: state.questRecords[quest.id] ?? emptyRecord(),
  }));
}

/** What evidence has added to the skills so far (principle 3: only quests cleared with evidence). */
export function evidenceGrowth(state: AppState, quests: Quests): EvidenceGrowth {
  return growthOf(questItems(state, quests), quests.rules, evolution.growth);
}

/**
 * The appraisal shown on screens: the finished one (or the previous one during a re-appraisal),
 * with skill values grown by evidence. Before any appraisal, the answers so far.
 */
export function grownAppraisal(
  state: AppState,
  data: EvolutionData,
  answers = (shownAppraisal(state) ?? state.diagnosis).answers,
): Appraisal {
  const shown = shownAppraisal(state);
  const skipped = shown ? skippedIn(shown) : skippedCount(state);
  return appraise(answers, data, skipped, evidenceGrowth(state, data.quests));
}

/** Skill values as appraised, before evidence growth (for what one more clear would add). */
export function appraisedLevels(state: AppState, data: EvolutionData): Map<string, number> {
  const shown = shownAppraisal(state);
  const skipped = shown ? skippedIn(shown) : skippedCount(state);
  return levelsOf(appraise((shown ?? state.diagnosis).answers, data, skipped));
}

export const levelsOf = (a: Pick<Appraisal, 'userSkills'>) =>
  new Map(a.userSkills.map((s) => [s.skillId, s.currentLevel]));

/** Where the user stands on a road, after evidence. Null before the first appraisal. */
export function roadEvolution(
  state: AppState,
  data: EvolutionData,
  routeId: RouteId,
): EvolutionStatus | null {
  if (!shownAppraisal(state)) return null;
  const route = data.routes.items.find((r) => r.id === routeId);
  if (!route) return null;
  const chain = data.quests.chains[routeId].map((quest) => ({
    quest,
    record: state.questRecords[quest.id] ?? emptyRecord(),
  }));
  return evolutionOf(
    route,
    chain,
    levelsOf(grownAppraisal(state, data)),
    evolution,
    data.quests.rules,
  );
}

/** "SPECIALIST（専門家）" style label, English first (docs/21). */
export const stageTitle = (g: { nameEn: string; nameJa: string }) => `${g.nameEn}（${g.nameJa}）`;

/**
 * A stage not yet in sight: the first two letters, the rest veiled (docs/21 シルエット＋名称の一部).
 * Spaces stay so the shape of the name shows.
 */
export const veiledName = (nameEn: string) =>
  nameEn.slice(0, 2) + nameEn.slice(2).replace(/[A-Z]/g, '・');

const shortName = (id: string) => taxonomy.skills.find((s) => s.id === id)?.shortName ?? id;

/** "証拠つきクリア あと2件 ・ AI活用 47→57": what the gate still needs, in one line. */
export function remainingLine(gate: Gate): string {
  const parts: string[] = [];
  const left = gate.clearsNeeded - gate.clearsDone;
  if (left > 0) parts.push(`証拠つきクリア あと${left}件`);
  for (const s of gate.skills) {
    if (!s.met) parts.push(`${shortName(s.skillId)} ${s.current}→${s.threshold}`);
  }
  return parts.join(' ・ ');
}

/**
 * "この一歩で進むもの" (docs/21 §2): the gate this quest counts toward and the skills one clear
 * with evidence would raise. Null when it moves nothing.
 */
export function stepLine(
  quest: Quest,
  status: EvolutionStatus | null,
  state: AppState,
  data: EvolutionData,
): string | null {
  const growth = evidenceGrowth(state, data.quests);
  const e = stepEffect(
    quest,
    status,
    appraisedLevels(state, data),
    growth,
    evolution,
    data.quests.rules,
  );
  const parts: string[] = [];
  if (e.gate) {
    const reached = status !== null && e.gate.stage <= status.reached;
    parts.push(
      reached
        ? `${e.gate.label}は到達済み`
        : e.clearsLeft > 0
          ? `${e.gate.label}まで あと${e.clearsLeft}件`
          : `${e.gate.label}のクリア数は達成`,
    );
  }
  for (const s of e.skills) parts.push(`${shortName(s.skillId)} ${s.from}→${s.to}`);
  return parts.length > 0 ? parts.join(' ・ ') : null;
}
