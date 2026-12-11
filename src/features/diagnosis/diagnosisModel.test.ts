// @vitest-environment node
import { diagnosis, gamification, routes, taxonomy } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import type { Answers } from '../../data/schemas.ts';
import { appraise } from '../../domain/appraisal.ts';
import type { AppState } from '../../lib/appState.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { loadState, memoryStore, saveState } from '../../lib/storage.ts';
import { must } from '../../test/must.ts';
import {
  answerSkipped,
  back,
  buildResult,
  choicesFor,
  choose,
  confirm,
  currentQuestion,
  flowProgress,
  isChosen,
  isInProgress,
  orderedQuestions,
  skip,
  skippedCount,
  toggle,
  type DiagnosisData,
  type Question,
} from './diagnosisModel.ts';

const data: DiagnosisData = { taxonomy, diagnosis, routes, gamification };
const today = '2026-12-11';
const questions = orderedQuestions(diagnosis);
const total = questions.length;
const q = (id: string): Question =>
  must(
    questions.find((x) => x.id === id),
    id,
  );
const hpChoice = must(gamification.hp.choices[1]);

/** Answers the current question with the given answers (multi: toggles then confirms). */
function answerCurrent(state: AppState, answers: Answers): AppState {
  const question = must(currentQuestion(state, diagnosis), 'current question');
  if (question.kind === 'energy') return choose(state, question, hpChoice.value, diagnosis, today);
  const value = answers[question.id as keyof Answers];
  if (Array.isArray(value)) {
    const toggled = value.reduce((s, v) => toggle(s, question, v), state);
    return confirm(toggled, question, diagnosis, today);
  }
  if (value === '') return skip(state, question, diagnosis, today);
  return choose(state, question, value, diagnosis, today);
}

function runAll(answers: Answers, start = defaultState()): AppState {
  let s = start;
  for (let i = 0; i < total; i++) s = answerCurrent(s, answers);
  return s;
}

describe('one question per screen', () => {
  it('starts at the first question with nothing answered', () => {
    const s = defaultState();
    expect(currentQuestion(s, diagnosis)?.id).toBe(questions[0]?.id);
    expect(flowProgress(s, diagnosis)).toEqual({ number: 1, total, answered: 0, skipped: 0 });
    expect(isInProgress(s)).toBe(false);
  });

  it('a single choice answers and moves to the next question', () => {
    const s = choose(defaultState(), q('occupation'), 'sales', diagnosis, today);
    expect(s.diagnosis.answers.occupation).toBe('sales');
    expect(s.diagnosis.responses['occupation']).toBe('answered');
    expect(currentQuestion(s, diagnosis)?.id).toBe(questions[1]?.id);
    expect(isInProgress(s)).toBe(true);
  });

  it('evidence and HP show no choice until answered, although they hold a default value', () => {
    const s = defaultState();
    expect(s.diagnosis.answers.evidence).toBe(diagnosis.defaultAnswers.evidence);
    for (const c of choicesFor(q('evidence'), data))
      expect(isChosen(s, q('evidence'), c.value)).toBe(false);
    const answered = choose(s, q('evidence'), 2, diagnosis, today);
    expect(isChosen(answered, q('evidence'), 2)).toBe(true);
  });

  it('HP uses the three home choices and also sets the home HP', () => {
    expect(choicesFor(q('energy'), data)).toEqual(gamification.hp.choices);
    const s = choose(defaultState(), q('energy'), 30, diagnosis, today);
    expect(s.diagnosis.answers.energy).toBe(30);
    expect(s.hp).toBe(30);
  });

  it('multi choice toggles, respects the maximum, and confirms', () => {
    const strengths = q('strengths');
    const max = must(strengths.max);
    let s = defaultState();
    const values = strengths.options.map((o) => String(o.value));
    for (const v of values.slice(0, max + 1)) s = toggle(s, strengths, v);
    expect(s.diagnosis.answers.strengths).toEqual(values.slice(0, max));
    s = toggle(s, strengths, values[0] ?? '');
    expect(s.diagnosis.answers.strengths).toEqual(values.slice(1, max));
    // Toggling does not move on; confirming does.
    expect(s.diagnosis.currentStep).toBe(0);
    s = confirm(s, strengths, diagnosis, today);
    expect(s.diagnosis.responses['strengths']).toBe('answered');
  });

  it('confirming a multi question with nothing chosen counts as skipped', () => {
    const s = confirm(defaultState(), q('values'), diagnosis, today);
    expect(s.diagnosis.responses['values']).toBe('skipped');
  });

  it('back goes to the previous question and keeps the answer shown', () => {
    let s = choose(defaultState(), q('occupation'), 'sales', diagnosis, today);
    s = back(s);
    expect(currentQuestion(s, diagnosis)?.id).toBe('occupation');
    expect(isChosen(s, q('occupation'), 'sales')).toBe(true);
    expect(back(back(s)).diagnosis.currentStep).toBe(0);
  });
});

describe('skipping', () => {
  it('records the skip, moves on, and counts it', () => {
    const s = skip(defaultState(), q('occupation'), diagnosis, today);
    expect(s.diagnosis.responses['occupation']).toBe('skipped');
    expect(s.diagnosis.answers.occupation).toBe('');
    expect(s.diagnosis.currentStep).toBe(1);
    expect(skippedCount(s)).toBe(1);
  });

  it('a skipped evidence question counts as self-report only, never as the default 1', () => {
    const s = skip(defaultState(), q('evidence'), diagnosis, today);
    expect(s.diagnosis.answers.evidence).toBe(0);
  });

  it('a skipped HP stays at the neutral default and does not change the home HP', () => {
    const before = { ...defaultState(), hp: 30 };
    const s = skip(before, q('energy'), diagnosis, today);
    expect(s.diagnosis.answers.energy).toBe(diagnosis.defaultAnswers.energy);
    expect(s.hp).toBe(30);
  });

  it('answering a skipped question later removes the skip', () => {
    let s = skip(defaultState(), q('occupation'), diagnosis, today);
    s = choose(back(s), q('occupation'), 'sales', diagnosis, today);
    expect(skippedCount(s)).toBe(0);
  });
});

describe('completion and the result', () => {
  const sales = must(modelCases.cases.find((c) => c.id === 'sales'));

  it.each(modelCases.cases.map((c) => [c.id, c] as const))(
    'answering %s through the flow stores exactly its answers (HP from the 3 choices)',
    (_id, c) => {
      const s = runAll(c.answers);
      expect(s.diagnosis.answers).toEqual({ ...c.answers, energy: hpChoice.value });
      expect(s.diagnosis.completedAt).toBe(today);
      expect(currentQuestion(s, diagnosis)).toBeNull();
      expect(isInProgress(s)).toBe(false);
    },
  );

  it('the result is the appraisal of the stored answers', () => {
    const s = runAll(sales.answers);
    const a = appraise(s.diagnosis.answers, data);
    const r = buildResult(s, data);
    expect(r.className).toBe(a.className);
    expect(r.confidence).toBe(a.confidence);
    expect(r.skipped).toBe(0);
    expect(r.skipPenalty).toBe(0);
    expect(r.topSkillNames).toHaveLength(a.topSkillIds.length);
    expect(r.bestRoute?.id).toBe(a.routeFits[0]?.routeId);
  });

  it('skipped questions lower the confidence, and answering them raises it again', () => {
    const answers: Answers = { ...sales.answers, lifeStage: '', risk: '' };
    const s = runAll(answers);
    const r = buildResult(s, data);
    expect(r.skipped).toBe(2);
    expect(r.skipPenalty).toBe(2 * diagnosis.scoring.confidence.skip.perSkipped);

    // From the result, go to the first skipped question, answer it, then the next skipped one.
    let t = answerSkipped(s, diagnosis);
    expect(currentQuestion(t, diagnosis)?.id).toBe('lifeStage');
    t = choose(t, q('lifeStage'), sales.answers.lifeStage, diagnosis, today);
    expect(currentQuestion(t, diagnosis)?.id).toBe('risk');
    t = choose(t, q('risk'), sales.answers.risk, diagnosis, today);
    expect(currentQuestion(t, diagnosis)).toBeNull();
    expect(buildResult(t, data).confidence).toBe(r.confidence + r.skipPenalty);
    expect(t.diagnosis.completedAt).toBe(today);
  });
});

describe('saved mid-way', () => {
  it('the position and answers survive a save and reload', () => {
    let s = choose(defaultState(), q('occupation'), 'engineer', diagnosis, today);
    s = skip(s, q('years'), diagnosis, today);
    const kv = memoryStore();
    saveState(kv, s, new Date('2026-12-11T00:00:00Z'));
    const loaded = loadState(kv, defaultState);
    expect(loaded.state).toEqual(s);
    expect(currentQuestion(loaded.state, diagnosis)?.id).toBe(questions[2]?.id);
  });
});
