// @vitest-environment node
// Re-appraisal: until the new appraisal is finished, every screen keeps showing the previous one.
import { catalog } from '../../data/catalog.ts';
import { diagnosis, gamification, quests, routes, taxonomy } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import type { AppState } from '../../lib/appState.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { must } from '../../test/must.ts';
import { buildCodex } from '../codex/codexModel.ts';
import { activeRouteId, buildHomeModel } from '../home/homeModel.ts';
import { buildMapModel, buildStatusModel } from '../map/mapModel.ts';
import { restartDiagnosis } from '../notebook/notebookModel.ts';
import {
  choose,
  currentQuestion,
  isInProgress,
  orderedQuestions,
  shownAppraisal,
  skip,
} from './diagnosisModel.ts';

const today = '2026-12-11';
const data = { taxonomy, diagnosis, routes, quests, catalog, gamification };
const sales = must(modelCases.cases.find((c) => c.id === 'sales'));
const medical = must(modelCases.cases.find((c) => c.id !== 'sales'));

const finished: AppState = {
  ...defaultState(),
  diagnosis: {
    answers: sales.answers,
    currentStep: 13,
    responses: {},
    completedAt: '2026-12-01',
    previous: null,
  },
};

/** Answers the first question of the re-appraisal differently. */
function redoFirstQuestion(state: AppState): AppState {
  const q = must(currentQuestion(state, diagnosis));
  return choose(state, q, medical.answers.occupation, diagnosis, today);
}

describe('during a re-appraisal', () => {
  const redoing = redoFirstQuestion(restartDiagnosis(finished));

  it('is in progress from the moment it starts, before any answer', () => {
    expect(isInProgress(restartDiagnosis(finished))).toBe(true);
  });

  it('the shown appraisal stays the previous one while answers change', () => {
    expect(redoing.diagnosis.answers.occupation).toBe(medical.answers.occupation);
    expect(shownAppraisal(redoing)?.answers).toEqual(sales.answers);
    expect(shownAppraisal(redoing)?.completedAt).toBe('2026-12-01');
  });

  it('map, status, codex and home are the same as before the re-appraisal', () => {
    expect(buildMapModel(redoing, data, today)).toEqual(buildMapModel(finished, data, today));
    expect(buildStatusModel(redoing, data)).toEqual(buildStatusModel(finished, data));
    expect(buildCodex(redoing, data)).toEqual(buildCodex(finished, data));
    expect(activeRouteId(redoing, data)).toBe(activeRouteId(finished, data));
    const home = buildHomeModel(redoing, data, today);
    expect(home.needsDiagnosis).toBe(false);
    expect(home.today).toEqual(buildHomeModel(finished, data, today).today);
  });

  it('finishing replaces the previous appraisal with the new one', () => {
    let s = redoing;
    for (let i = 1; i < orderedQuestions(diagnosis).length; i++) {
      s = skip(s, must(currentQuestion(s, diagnosis)), diagnosis, today);
    }
    expect(s.diagnosis.completedAt).toBe(today);
    expect(s.diagnosis.previous).toBeNull();
    expect(shownAppraisal(s)?.answers.occupation).toBe(medical.answers.occupation);
  });
});
