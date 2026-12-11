/**
 * これまでの道のり鑑定 as a one-question-per-screen flow (docs/15 §4, docs/09 §2.1).
 * Pure state updaters on AppState: every answer is stored right away, so the store persists the
 * position and the flow can be resumed later. Skipping is always allowed and is recorded, because
 * each skipped question lowers the 確からしさ of the result (diagnosis.scoring.confidence.skip).
 */
import type { Answers, Diagnosis, Gamification, Routes, Taxonomy } from '../../data/schemas.ts';
import { appraise } from '../../domain/appraisal.ts';
import type { IsoDate } from '../../domain/date.ts';
import type { AppState } from '../../lib/appState.ts';

export interface DiagnosisData {
  taxonomy: Taxonomy;
  diagnosis: Diagnosis;
  routes: Routes;
  gamification: Gamification;
}

export type Question = Diagnosis['questions'][number];
export type QuestionId = keyof Answers;
export type ChoiceValue = string | number;

export interface Choice {
  value: ChoiceValue;
  label: string;
  desc?: string;
}

export function orderedQuestions(diagnosis: Diagnosis): Question[] {
  return [...diagnosis.questions].sort((a, b) => a.order - b.order);
}

/** The choices of a question. HP uses the same three choices as the home screen. */
export function choicesFor(q: Question, data: Pick<DiagnosisData, 'gamification'>): Choice[] {
  if (q.kind === 'energy') return data.gamification.hp.choices;
  return q.options;
}

/** The question shown now, or null when the flow is at the result. */
export function currentQuestion(state: AppState, diagnosis: Diagnosis): Question | null {
  return orderedQuestions(diagnosis)[state.diagnosis.currentStep] ?? null;
}

export function isAnswered(state: AppState, q: Question): boolean {
  return state.diagnosis.responses[q.id] === 'answered';
}

export function isChosen(state: AppState, q: Question, value: ChoiceValue): boolean {
  const answer = state.diagnosis.answers[q.id as QuestionId];
  if (Array.isArray(answer)) return answer.includes(String(value));
  // Evidence and HP always hold a value (defaults 1 and 60), so only show a choice once answered.
  return isAnswered(state, q) && answer === value;
}

export function skippedCount(state: AppState): number {
  return Object.values(state.diagnosis.responses).filter((r) => r === 'skipped').length;
}

export interface FlowProgress {
  /** 1-based number of the current question (total + 1 at the result). */
  number: number;
  total: number;
  answered: number;
  skipped: number;
}

export function flowProgress(state: AppState, diagnosis: Diagnosis): FlowProgress {
  const total = diagnosis.questions.length;
  const skipped = skippedCount(state);
  const answered = Object.values(state.diagnosis.responses).length - skipped;
  return { number: state.diagnosis.currentStep + 1, total, answered, skipped };
}

/** True while a diagnosis has been started but not finished (the home offers to resume it). */
export function isInProgress(state: AppState): boolean {
  const d = state.diagnosis;
  return (
    d.completedAt === null &&
    (d.currentStep > 0 || Object.keys(d.responses).length > 0 || d.previous !== null)
  );
}

export interface Appraisal {
  answers: AppState['diagnosis']['answers'];
  responses: AppState['diagnosis']['responses'];
  completedAt: string;
}

/**
 * The appraisal the screens show: the finished one, or during a re-appraisal the previous one
 * until the new one is finished. Null before the first diagnosis is finished.
 */
export function shownAppraisal(state: AppState): Appraisal | null {
  const d = state.diagnosis;
  if (d.completedAt !== null) {
    return { answers: d.answers, responses: d.responses, completedAt: d.completedAt };
  }
  return d.previous;
}

export const skippedIn = (a: Pick<Appraisal, 'responses'>) =>
  Object.values(a.responses).filter((r) => r === 'skipped').length;

// ---------- actions ----------

function withAnswer(answers: Answers, q: Question, value: ChoiceValue | string[]): Answers {
  switch (q.kind) {
    case 'multi':
      return { ...answers, [q.id]: Array.isArray(value) ? value : [] };
    case 'evidence':
    case 'energy':
      return { ...answers, [q.id]: Number(value) };
    case 'single':
      return { ...answers, [q.id]: String(value) };
  }
}

/**
 * What a skipped question counts as. Evidence counts as 0 (self-report only): a skipped answer
 * must not raise skill evidence (principle 3). HP stays at the neutral default.
 */
function skipValue(q: Question, diagnosis: Diagnosis): ChoiceValue | string[] {
  switch (q.kind) {
    case 'multi':
      return [];
    case 'evidence':
      return 0;
    case 'energy':
      return diagnosis.defaultAnswers.energy;
    case 'single':
      return '';
  }
}

/**
 * Moves on from question `index`. During the first pass: the next question, and at the end the
 * diagnosis is completed. After completion (answering skipped questions): the next skipped one,
 * else the result.
 */
function advance(state: AppState, index: number, diagnosis: Diagnosis, today: IsoDate): AppState {
  const questions = orderedQuestions(diagnosis);
  const total = questions.length;
  const d = state.diagnosis;
  if (d.completedAt === null) {
    const next = index + 1;
    return {
      ...state,
      diagnosis: {
        ...d,
        currentStep: next,
        completedAt: next >= total ? today : null,
        // Once finished, the new appraisal replaces the one kept during the re-appraisal.
        previous: next >= total ? null : d.previous,
      },
    };
  }
  const nextSkipped = questions.findIndex((q, i) => i > index && d.responses[q.id] === 'skipped');
  return { ...state, diagnosis: { ...d, currentStep: nextSkipped === -1 ? total : nextSkipped } };
}

function record(
  state: AppState,
  q: Question,
  value: ChoiceValue | string[],
  response: 'answered' | 'skipped',
): AppState {
  return {
    ...state,
    // Answering the HP question also sets the HP shown on the home screen (same self-report).
    // Skipping it leaves the home HP as it was.
    hp: q.kind === 'energy' && response === 'answered' ? Number(value) : state.hp,
    diagnosis: {
      ...state.diagnosis,
      answers: withAnswer(state.diagnosis.answers, q, value),
      responses: { ...state.diagnosis.responses, [q.id]: response },
    },
  };
}

const indexOf = (q: Question, diagnosis: Diagnosis) =>
  orderedQuestions(diagnosis).findIndex((x) => x.id === q.id);

/** Answers a one-choice question (single, evidence, HP) and moves on. */
export function choose(
  state: AppState,
  q: Question,
  value: ChoiceValue,
  diagnosis: Diagnosis,
  today: IsoDate,
): AppState {
  return advance(record(state, q, value, 'answered'), indexOf(q, diagnosis), diagnosis, today);
}

/** Toggles a choice of a multi-choice question; stays on the question. Ignored beyond `max`. */
export function toggle(state: AppState, q: Question, value: ChoiceValue): AppState {
  const current = state.diagnosis.answers[q.id as QuestionId];
  const list = Array.isArray(current) ? current : [];
  const v = String(value);
  const next = list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  if (q.max !== undefined && next.length > q.max) return state;
  return {
    ...state,
    diagnosis: { ...state.diagnosis, answers: withAnswer(state.diagnosis.answers, q, next) },
  };
}

/** Confirms a multi-choice question. Nothing chosen counts as skipped. */
export function confirm(
  state: AppState,
  q: Question,
  diagnosis: Diagnosis,
  today: IsoDate,
): AppState {
  const current = state.diagnosis.answers[q.id as QuestionId];
  if (!Array.isArray(current) || current.length === 0) return skip(state, q, diagnosis, today);
  return advance(record(state, q, current, 'answered'), indexOf(q, diagnosis), diagnosis, today);
}

export function skip(state: AppState, q: Question, diagnosis: Diagnosis, today: IsoDate): AppState {
  return advance(
    record(state, q, skipValue(q, diagnosis), 'skipped'),
    indexOf(q, diagnosis),
    diagnosis,
    today,
  );
}

export function back(state: AppState): AppState {
  const step = state.diagnosis.currentStep;
  if (step === 0) return state;
  return { ...state, diagnosis: { ...state.diagnosis, currentStep: step - 1 } };
}

/** From the result: go to the first skipped question (answering it raises the confidence). */
export function answerSkipped(state: AppState, diagnosis: Diagnosis): AppState {
  const first = orderedQuestions(diagnosis).findIndex(
    (q) => state.diagnosis.responses[q.id] === 'skipped',
  );
  if (first === -1) return state;
  return { ...state, diagnosis: { ...state.diagnosis, currentStep: first } };
}

// ---------- result ----------

export interface ResultModel {
  className: string;
  epithet: string;
  uniqueSkill: string;
  confidence: number;
  confidenceLabel: string;
  skipped: number;
  /** How much the skipped questions lowered the confidence. */
  skipPenalty: number;
  topSkillNames: string[];
  bestRoute: { id: string; name: string } | null;
}

export function buildResult(state: AppState, data: DiagnosisData): ResultModel {
  const skipped = skippedCount(state);
  const a = appraise(state.diagnosis.answers, data, skipped);
  const full = appraise(state.diagnosis.answers, data, 0).confidence;
  const skillName = (id: string) => data.taxonomy.skills.find((s) => s.id === id)?.name ?? id;
  const best = data.routes.items.find((r) => r.id === a.routeFits[0]?.routeId);
  return {
    className: a.className,
    epithet: a.epithet,
    uniqueSkill: a.uniqueSkill,
    confidence: a.confidence,
    confidenceLabel: a.confidenceLabel,
    skipped,
    skipPenalty: full - a.confidence,
    topSkillNames: a.topSkillIds.map(skillName),
    bestRoute: best ? { id: best.id, name: best.name } : null,
  };
}
