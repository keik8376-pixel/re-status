/**
 * Everything the home screen 「今日の冒険」 shows, derived from AppState + data.
 * Pure: `today` is passed in. The screen renders this and dispatches the actions below.
 */
import type {
  Diagnosis,
  Gamification,
  Quest,
  Quests,
  RouteId,
  Routes,
  Taxonomy,
} from '../../data/schemas.ts';
import type { AppState } from '../../lib/appState.ts';
import { appraise } from '../../domain/appraisal.ts';
import { isInProgress, shownAppraisal } from '../diagnosis/diagnosisModel.ts';
import type { IsoDate } from '../../domain/date.ts';
import {
  checkinExp,
  hpLabel,
  levelFor,
  normalizeCheckins,
  prefersRest,
  streak,
  weekStamps,
  type LevelInfo,
} from '../../domain/gamification.ts';
import {
  daysLeft,
  emptyRecord,
  isOpen,
  nextActions,
  nextStep,
  progress,
  questExp,
  questsForRoute,
  toggleStep,
  type QuestRecord,
} from '../../domain/quests.ts';
import type { EvolutionStatus } from '../../domain/evolution.ts';
import { roadEvolution } from '../evolution/evolutionModel.ts';

export interface HomeData {
  taxonomy: Taxonomy;
  diagnosis: Diagnosis;
  routes: Routes;
  quests: Quests;
  gamification: Gamification;
}

export interface TodayQuest {
  quest: Quest;
  routeShortName: string | null;
  daysLeft: number;
  progress: number;
  /** The next unchecked step and its index, or null when all steps are done (clear in the quest tab). */
  nextStep: { text: string; index: number } | null;
  /** True when this is the rest quest offered because HP is low. */
  isRestForLowHp: boolean;
}

export interface HomeModel {
  level: LevelInfo;
  hp: { value: number; label: string };
  checkedInToday: boolean;
  streakDays: number;
  stamps: boolean[];
  /** Null until the diagnosis is done: the home then asks for the diagnosis first. */
  routeId: RouteId | null;
  today: TodayQuest | null;
  /** Title of the quest that comes after today's, for 「明日の予告」. */
  tomorrowTitle: string | null;
  needsDiagnosis: boolean;
  /** Question number to resume the diagnosis from, when it was started but not finished. */
  diagnosisResumeAt: number | null;
  /** Where the user stands on the road the home follows (the flask's level). Null before the diagnosis. */
  evolution: EvolutionStatus | null;
  /** 火加減 (docs/23): HP as the heat under the flask. Low HP is a slow fire, never a penalty. */
  heat: Heat;
}

export type Heat = 'high' | 'mid' | 'low';

/** The top HP choice is a strong fire; the HP that offers rest first is a low one. */
export function heatOf(hp: number, g: Gamification): Heat {
  if (prefersRest(hp, g)) return 'low';
  const top = Math.max(...g.hp.choices.map((c) => c.value));
  return hp >= top ? 'high' : 'mid';
}

export function allQuests(state: AppState, quests: Quests): Quest[] {
  return [...Object.values(quests.chains).flat(), ...state.customQuests];
}

const recordOf = (state: AppState, id: string): QuestRecord =>
  state.questRecords[id] ?? emptyRecord();

export function totalExp(state: AppState, data: Pick<HomeData, 'quests' | 'gamification'>): number {
  const fromQuests = allQuests(state, data.quests).reduce(
    (sum, q) => sum + questExp(q, recordOf(state, q.id), data.quests),
    0,
  );
  return checkinExp(state.checkins, data.gamification) + fromQuests;
}

/** The route the home follows: the chosen one, else the best fit from the diagnosis. */
export function activeRouteId(state: AppState, data: HomeData): RouteId | null {
  if (state.chosenRouteId) return state.chosenRouteId;
  const shown = shownAppraisal(state);
  if (!shown) return null;
  return appraise(shown.answers, data).routeFits[0]?.routeId ?? null;
}

export function buildHomeModel(state: AppState, data: HomeData, today: IsoDate): HomeModel {
  const g = data.gamification;
  const routeId = activeRouteId(state, data);
  const planStart = state.questPlanStart ?? today;

  let todayQuest: TodayQuest | null = null;
  let tomorrowTitle: string | null = null;

  if (routeId) {
    const routeQuests = [
      ...questsForRoute(routeId, data.quests),
      ...state.customQuests, // the user's own quests, whatever route they were made for
    ];
    const items = routeQuests.map((quest) => ({ quest, record: recordOf(state, quest.id) }));
    const ordered = nextActions(items, planStart, data.quests.rules);

    const rest = prefersRest(state.hp, g)
      ? items.find((i) => i.quest.category === 'rest' && isOpen(i.record))
      : undefined;
    const pick = rest ?? ordered[0];

    if (pick) {
      const step = nextStep(pick.quest, pick.record);
      const route = data.routes.items.find((r) => r.id === pick.quest.routeId);
      todayQuest = {
        quest: pick.quest,
        routeShortName: route?.shortName ?? null,
        daysLeft: daysLeft(pick.quest, pick.record, planStart, today),
        progress: progress(pick.quest, pick.record),
        nextStep: step === null ? null : { text: step, index: pick.quest.steps.indexOf(step) },
        isRestForLowHp: rest !== undefined,
      };
      tomorrowTitle = ordered.find((i) => i.quest.id !== pick.quest.id)?.quest.title ?? null;
    }
  }

  return {
    level: levelFor(totalExp(state, data), g),
    hp: { value: state.hp, label: hpLabel(state.hp, g) },
    checkedInToday: normalizeCheckins(state.checkins).includes(today),
    streakDays: streak(state.checkins, today, g),
    stamps: weekStamps(state.checkins, today),
    routeId,
    today: todayQuest,
    tomorrowTitle,
    needsDiagnosis: !shownAppraisal(state),
    diagnosisResumeAt: isInProgress(state) ? state.diagnosis.currentStep + 1 : null,
    evolution: routeId ? roadEvolution(state, data, routeId) : null,
    heat: heatOf(state.hp, g),
  };
}

// ---------- actions (pure state updaters) ----------

export function checkIn(state: AppState, today: IsoDate): AppState {
  if (state.checkins.includes(today)) return state;
  return { ...state, checkins: [...state.checkins, today] };
}

export function setHp(state: AppState, hp: number): AppState {
  return state.hp === hp ? state : { ...state, hp };
}

/** Checks one step of a quest from the home card. Starts the plan on the first recorded step. */
export function completeStep(
  state: AppState,
  questId: string,
  index: number,
  today: IsoDate,
): AppState {
  const record = recordOf(state, questId);
  if (record.checkedSteps.includes(index)) return state;
  return {
    ...state,
    questPlanStart: state.questPlanStart ?? today,
    questRecords: { ...state.questRecords, [questId]: toggleStep(record, index) },
  };
}
