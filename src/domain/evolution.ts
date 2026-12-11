/**
 * 進化ツリー (docs/21): each road has three stages after where the user stands — 第1進化,
 * 第2進化 and 最終真価 (shown as 目指す姿, never promised). A stage is reached by clearing that
 * stage's quests with evidence and by the road's skills reaching the stage's threshold; stages
 * are reached in order. Skill values rise only with evidence (principle 3), within placeholder
 * limits (data/evolution.json growth). Nothing here goes down as a penalty (principle 4).
 */
import type { Evolution, Quest, Quests, Routes } from '../data/schemas.ts';
import { grownLevel, type EvidenceGrowth } from './appraisal.ts';
import { average, clamp, roundHalfUp } from './math.ts';
import { requiresEvidence, type QuestRecord, type QuestWithRecord } from './quests.ts';

export type StageNumber = 1 | 2 | 3;
type Route = Routes['items'][number];
type GateStage = Evolution['gates']['stages'][number];

/** Cleared in a way that counts: with evidence, or a rest quest (recorded only). */
export function countsAsCleared(
  quest: Quest,
  record: QuestRecord,
  rules: Quests['rules'],
): boolean {
  if (record.status !== 'done') return false;
  return !requiresEvidence(quest, rules) || record.evidence.trim() !== '';
}

/** Raw skill gains from every quest cleared with evidence (caps are applied by the appraisal). */
export function evidenceGains(
  items: readonly QuestWithRecord[],
  rules: Quests['rules'],
  growth: Evolution['growth'],
): Map<string, number> {
  const gains = new Map<string, number>();
  for (const { quest, record } of items) {
    if (!countsAsCleared(quest, record, rules) || !requiresEvidence(quest, rules)) continue;
    const gain = growth.gainByHorizon[quest.horizon] ?? 0;
    if (gain <= 0) continue;
    for (const skillId of quest.skillIds) gains.set(skillId, (gains.get(skillId) ?? 0) + gain);
  }
  return gains;
}

export function growthOf(
  items: readonly QuestWithRecord[],
  rules: Quests['rules'],
  growth: Evolution['growth'],
): EvidenceGrowth {
  return {
    gains: evidenceGains(items, rules, growth),
    perSkillCap: growth.perSkillCap,
    ceiling: growth.ceiling,
  };
}

/** Which stage's path a chain quest is on, from its planned due days (not extensions). */
export function stageOfQuest(quest: Quest, gates: Evolution['gates']): StageNumber {
  const s = gates.stages.find((g) => g.maxDueInDays === null || quest.dueInDays <= g.maxDueInDays);
  return s?.stage ?? 3;
}

/** The skill value a stage asks for: baseline + (target − baseline) × fraction, rounded. */
export function stageThreshold(target: number, fraction: number, baseline: number): number {
  if (target <= baseline) return target;
  return roundHalfUp(baseline + (target - baseline) * fraction);
}

export interface GateSkill {
  skillId: string;
  current: number;
  threshold: number;
  met: boolean;
}

export interface Gate {
  stage: StageNumber;
  label: string;
  pathLabel: string;
  nameEn: string;
  nameJa: string;
  questIds: string[];
  clearsDone: number;
  clearsNeeded: number;
  skills: GateSkill[];
  met: boolean;
  /** 0-100 toward this gate: half quests cleared, half skills toward their thresholds. */
  progress: number;
}

export interface EvolutionStatus {
  routeId: Route['id'];
  emblem: Evolution['routes'][Route['id']]['emblem'];
  /** Stages reached in order: 0 = where the user stands, 3 = 最終真価. */
  reached: 0 | StageNumber;
  gates: [Gate, Gate, Gate];
  /** The next stage to reach, or null when 最終真価 is reached. */
  next: Gate | null;
}

function gateOf(
  g: GateStage,
  route: Route,
  chain: readonly QuestWithRecord[],
  level: (skillId: string) => number,
  evolution: Evolution,
  rules: Quests['rules'],
): Gate {
  const { baseline } = evolution.gates;
  const onPath = chain.filter((i) => stageOfQuest(i.quest, evolution.gates) === g.stage);
  const clearsDone = onPath.filter((i) => countsAsCleared(i.quest, i.record, rules)).length;
  const clearsNeeded = Math.min(g.clearsNeeded, onPath.length);
  const skills = route.requiredSkills.map((r) => {
    const threshold = stageThreshold(r.targetLevel, g.skillFraction, baseline);
    const current = level(r.skillId);
    return { skillId: r.skillId, current, threshold, met: current >= threshold };
  });
  const questShare = clearsNeeded === 0 ? 1 : Math.min(1, clearsDone / clearsNeeded);
  const skillShare =
    skills.length === 0
      ? 1
      : average(
          skills.map((s) =>
            s.threshold <= baseline
              ? 1
              : clamp((s.current - baseline) / (s.threshold - baseline), 0, 1),
          ),
        );
  const name = evolution.routes[route.id].stages[g.stage - 1];
  return {
    stage: g.stage,
    label: g.label,
    pathLabel: g.pathLabel,
    nameEn: name?.nameEn ?? '',
    nameJa: name?.nameJa ?? '',
    questIds: onPath.map((i) => i.quest.id),
    clearsDone,
    clearsNeeded,
    skills,
    met: clearsDone >= clearsNeeded && skills.every((s) => s.met),
    progress: roundHalfUp(((questShare + skillShare) / 2) * 100),
  };
}

/**
 * Where the user stands on a road. `chain` is the road's own quests with their records; `levels`
 * are skill values after evidence growth.
 */
export function evolutionOf(
  route: Route,
  chain: readonly QuestWithRecord[],
  levels: ReadonlyMap<string, number>,
  evolution: Evolution,
  rules: Quests['rules'],
): EvolutionStatus {
  const level = (id: string) => levels.get(id) ?? 0;
  const [g1, g2, g3] = evolution.gates.stages.map((g) =>
    gateOf(g, route, chain, level, evolution, rules),
  ) as [Gate, Gate, Gate];
  const gates: [Gate, Gate, Gate] = [g1, g2, g3];
  let reached: 0 | StageNumber = 0;
  for (const g of gates) {
    if (!g.met) break;
    reached = g.stage;
  }
  return {
    routeId: route.id,
    emblem: evolution.routes[route.id].emblem,
    reached,
    gates,
    next: reached === 3 ? null : gates[reached],
  };
}

/**
 * What one more clear of this quest would move: the gate's remaining count and the skills it
 * raises. `appraised` are the values before evidence growth, so the caps apply to the total.
 */
export function stepEffect(
  quest: Quest,
  status: EvolutionStatus | null,
  appraised: ReadonlyMap<string, number>,
  growth: EvidenceGrowth,
  evolution: Evolution,
  rules: Quests['rules'],
): {
  gate: Gate | null;
  clearsLeft: number;
  skills: { skillId: string; from: number; to: number }[];
} {
  const gate = status?.gates.find((g) => g.questIds.includes(quest.id)) ?? null;
  const add = requiresEvidence(quest, rules)
    ? (evolution.growth.gainByHorizon[quest.horizon] ?? 0)
    : 0;
  const skills = quest.skillIds.flatMap((skillId) => {
    const level = appraised.get(skillId) ?? 0;
    const gain = growth.gains.get(skillId) ?? 0;
    const from = grownLevel(level, gain, growth);
    const to = grownLevel(level, gain + add, growth);
    return to > from ? [{ skillId, from, to }] : [];
  });
  return {
    gate,
    clearsLeft: gate ? Math.max(0, gate.clearsNeeded - gate.clearsDone) : 0,
    skills,
  };
}
