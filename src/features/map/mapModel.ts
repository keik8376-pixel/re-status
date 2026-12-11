/**
 * マップ tab: the five routes drawn as roads from where the user stands, and the status sheet
 * (radar + skill gauges with the five axes). Pure: derived from AppState + data.
 *
 * Choosing a route is 「次の章の選び直し」, never a failure (principle 8, docs/11 §3): every choice
 * is appended to chapterHistory with an optional reason, and quest records are kept as they are.
 */
import type { Diagnosis, Quests, RouteId, Routes, Taxonomy } from '../../data/schemas.ts';
import {
  priorities,
  routeProgress,
  type RouteFit,
  type UserSkill,
} from '../../domain/appraisal.ts';
import type { IsoDate } from '../../domain/date.ts';
import { average, roundHalfUp } from '../../domain/math.ts';
import { daysLeft, emptyRecord, nextActions } from '../../domain/quests.ts';
import type { AppState, ChapterEntry } from '../../lib/appState.ts';
import { shownAppraisal } from '../diagnosis/diagnosisModel.ts';
import { evolution, grownAppraisal, levelsOf } from '../evolution/evolutionModel.ts';
import { evolutionOf, type EvolutionStatus } from '../../domain/evolution.ts';

export interface MapData {
  taxonomy: Taxonomy;
  diagnosis: Diagnosis;
  routes: Routes;
  quests: Quests;
}

type Route = Routes['items'][number];

export interface RequiredSkillView {
  skillId: string;
  name: string;
  current: number;
  target: number;
  reached: boolean;
}

export interface RouteView {
  route: Route;
  fit: RouteFit;
  /** 到達度 0-100 shown on screen (display baseline; differs from fit.proximity). */
  progress: number;
  isBestFit: boolean;
  isChosen: boolean;
  requiredSkills: RequiredSkillView[];
  /** The route's next open quest: its next checkpoint on the map. */
  nextCheckpoint: { title: string; daysLeft: number } | null;
  /** Where the user stands on this road's evolution tree (docs/21). Null before the appraisal. */
  evolution: EvolutionStatus | null;
}

export interface MapModel {
  routes: RouteView[];
  /** The appraised class, shown at the bottom of the evolution tree as where the user stands. */
  hereLabel: string;
  chosenRouteId: RouteId | null;
  /** Newest first. */
  history: (ChapterEntry & { routeName: string })[];
}

const skillName = (taxonomy: Taxonomy, id: string) =>
  taxonomy.skills.find((s) => s.id === id)?.name ?? id;

/** Skill values include what evidence has added (docs/21, principle 3). */
const appraisalOf = (state: AppState, data: MapData) => grownAppraisal(state, data);

export function buildMapModel(state: AppState, data: MapData, today: IsoDate): MapModel {
  const a = appraisalOf(state, data);
  const bestId = a.routeFits[0]?.routeId;
  const level = (id: string) => a.userSkills.find((s) => s.skillId === id)?.currentLevel ?? 0;
  const planStart = state.questPlanStart ?? today;
  const appraised = shownAppraisal(state) !== null;
  const levels = levelsOf(a);

  // Keep the data's route order on the map so roads do not move when answers change.
  const routes = data.routes.items.flatMap((route): RouteView[] => {
    const fit = a.routeFits.find((f) => f.routeId === route.id);
    if (!fit) return [];
    const chain = data.quests.chains[route.id].map((quest) => ({
      quest,
      record: state.questRecords[quest.id] ?? emptyRecord(),
    }));
    const next = nextActions(chain, planStart, data.quests.rules)[0];
    return [
      {
        route,
        fit,
        progress: routeProgress(
          route,
          a.userSkills,
          data.diagnosis.scoring.routeProgress.displayBaseline,
        ),
        isBestFit: route.id === bestId,
        isChosen: route.id === state.chosenRouteId,
        requiredSkills: route.requiredSkills.map((r) => ({
          skillId: r.skillId,
          name: skillName(data.taxonomy, r.skillId),
          current: level(r.skillId),
          target: r.targetLevel,
          reached: level(r.skillId) >= r.targetLevel,
        })),
        nextCheckpoint: next
          ? {
              title: next.quest.title,
              daysLeft: daysLeft(next.quest, next.record, planStart, today),
            }
          : null,
        evolution: appraised
          ? evolutionOf(route, chain, levels, evolution, data.quests.rules)
          : null,
      },
    ];
  });

  const routeName = (id: RouteId | null) =>
    data.routes.items.find((r) => r.id === id)?.shortName ?? '';
  return {
    routes,
    hereLabel: a.className,
    chosenRouteId: state.chosenRouteId,
    history: [...state.chapterHistory]
      .reverse()
      .map((e) => ({ ...e, routeName: routeName(e.chosenRouteId) })),
  };
}

/**
 * Chooses (or re-chooses) the route to follow. Records the chapter with the current life stage,
 * values and goal, and the user's optional reason. Quest records and evidence are untouched.
 */
export function chooseRoute(
  state: AppState,
  routeId: RouteId,
  today: IsoDate,
  note?: string,
): AppState {
  if (state.chosenRouteId === routeId) return state;
  const { lifeStage, values, goal } = (shownAppraisal(state) ?? state.diagnosis).answers;
  const trimmed = note?.trim();
  const entry: ChapterEntry = {
    date: today,
    lifeStage,
    values: [...values],
    goal,
    chosenRouteId: routeId,
    ...(trimmed ? { note: trimmed } : {}),
  };
  return {
    ...state,
    chosenRouteId: routeId,
    chapterHistory: [...state.chapterHistory, entry],
  };
}

// ---------- status ----------

export interface SkillView {
  skillId: string;
  name: string;
  categoryId: string;
  skill: UserSkill;
  evidenceLabel: string;
  priority: number;
  /** 1-3 when it is one of the skills to train next, else null. */
  topRank: number | null;
}

export interface StatusModel {
  radar: { categoryId: string; label: string; value: number }[];
  skills: SkillView[];
  confidence: number;
  confidenceLabel: string;
}

export function buildStatusModel(state: AppState, data: MapData): StatusModel {
  const a = appraisalOf(state, data);
  const p = priorities(a.userSkills, data);
  const categoryOf = (id: string) => data.taxonomy.skills.find((s) => s.id === id)?.category ?? '';
  const evidenceLabel = (level: number) =>
    data.taxonomy.evidenceLevels.find((e) => e.level === level)?.label ?? '';

  return {
    radar: data.taxonomy.skillCategories.map((c) => ({
      categoryId: c.id,
      label: c.radarLabel,
      value: roundHalfUp(
        average(
          a.userSkills.filter((s) => categoryOf(s.skillId) === c.id).map((s) => s.currentLevel),
        ),
      ),
    })),
    skills: a.userSkills.map((skill) => {
      const rank = a.topSkillIds.indexOf(skill.skillId);
      return {
        skillId: skill.skillId,
        name: skillName(data.taxonomy, skill.skillId),
        categoryId: categoryOf(skill.skillId),
        skill,
        evidenceLabel: evidenceLabel(skill.evidenceStrength),
        priority: p.get(skill.skillId) ?? 0,
        topRank: rank === -1 ? null : rank + 1,
      };
    }),
    confidence: a.confidence,
    confidenceLabel: a.confidenceLabel,
  };
}
