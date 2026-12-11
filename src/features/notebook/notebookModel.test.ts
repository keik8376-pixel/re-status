// @vitest-environment node
import { routes } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import type { AppState } from '../../lib/appState.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { must } from '../../test/must.ts';
import { exportFileName, isEmpty, restartDiagnosis, summarize } from './notebookModel.ts';

const mc = must(modelCases.cases[0]);
const lived: AppState = {
  ...defaultState(),
  diagnosis: {
    answers: mc.answers,
    currentStep: 13,
    responses: { occupation: 'answered', energy: 'skipped' },
    completedAt: '2026-12-01',
    previous: null,
  },
  chosenRouteId: 'cross',
  chapterHistory: [
    {
      date: '2026-12-02',
      lifeStage: mc.answers.lifeStage,
      values: mc.answers.values,
      goal: mc.answers.goal,
      chosenRouteId: 'cross',
    },
  ],
  questRecords: {
    'cross-1': {
      status: 'done',
      checkedSteps: [0],
      evidence: 'URL',
      dueShift: 0,
      completedAt: '2026-12-05',
    },
    'cross-2': { status: 'doing', checkedSteps: [], evidence: '  ', dueShift: 30 },
  },
  checkins: ['2026-12-05', '2026-12-05', '2026-12-06'],
  savedRecommendationIds: ['book-issue'],
};

describe('restartDiagnosis', () => {
  it('goes back to question 1 with the previous answers as starting choices', () => {
    const s = restartDiagnosis(lived);
    expect(s.diagnosis).toEqual({
      answers: mc.answers,
      currentStep: 0,
      responses: {},
      completedAt: null,
      previous: {
        answers: mc.answers,
        responses: { occupation: 'answered', energy: 'skipped' },
        completedAt: '2026-12-01',
      },
    });
  });

  it('restarting again mid-way keeps the last finished appraisal', () => {
    const once = restartDiagnosis(lived);
    expect(restartDiagnosis(once).diagnosis.previous).toEqual(once.diagnosis.previous);
  });

  it('keeps quest records, the chosen route, the chapter history and everything else', () => {
    expect({ ...restartDiagnosis(lived), diagnosis: null }).toEqual({ ...lived, diagnosis: null });
  });
});

describe('summarize', () => {
  it('counts what the records hold', () => {
    expect(summarize(lived, routes)).toEqual({
      appraisedAt: '2026-12-01',
      routeName: must(routes.items.find((r) => r.id === 'cross')).shortName,
      cleared: 1,
      evidence: 1,
      checkins: 2,
      saved: 1,
      ownQuests: 0,
    });
  });

  it('a fresh start is empty', () => {
    expect(isEmpty(summarize(defaultState(), routes))).toBe(true);
    expect(isEmpty(summarize(lived, routes))).toBe(false);
  });

  it('names the export by date', () => {
    expect(exportFileName('2026-12-11')).toBe('re-status-2026-12-11.json');
  });
});
