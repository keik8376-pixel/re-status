// @vitest-environment node
import { diagnosis, quests, routes, taxonomy } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import { appraise, routeProgress } from '../../domain/appraisal.ts';
import type { AppState } from '../../lib/appState.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { must } from '../../test/must.ts';
import { buildMapModel, buildStatusModel, chooseRoute, type MapData } from './mapModel.ts';

const data: MapData = { taxonomy, diagnosis, routes, quests };
const today = '2026-12-11';
const sales = must(modelCases.cases.find((c) => c.id === 'sales'));

function diagnosed(overrides: Partial<AppState> = {}): AppState {
  const s = defaultState();
  return {
    ...s,
    diagnosis: {
      answers: sales.answers,
      currentStep: 13,
      responses: {},
      completedAt: '2026-12-10',
      previous: null,
    },
    ...overrides,
  };
}

describe('map', () => {
  it('draws all five routes in data order, with 到達度 measured from the display baseline', () => {
    const m = buildMapModel(diagnosed(), data, today);
    const a = appraise(sales.answers, data);
    const baseline = diagnosis.scoring.routeProgress.displayBaseline;
    expect(m.routes.map((r) => r.route.id)).toEqual(routes.items.map((r) => r.id));
    for (const r of m.routes) {
      expect(r.progress).toBe(routeProgress(r.route, a.userSkills, baseline));
    }
  });

  it('marks exactly one best fit (the appraisal top) and nothing chosen at first', () => {
    const m = buildMapModel(diagnosed(), data, today);
    const a = appraise(sales.answers, data);
    expect(m.routes.filter((r) => r.isBestFit).map((r) => r.route.id)).toEqual([
      a.routeFits[0]?.routeId,
    ]);
    expect(m.routes.some((r) => r.isChosen)).toBe(false);
  });

  it('the next checkpoint is the first open quest of that route, not a common quest', () => {
    const m = buildMapModel(diagnosed(), data, today);
    for (const r of m.routes) {
      const titles = quests.chains[r.route.id].map((q) => q.title);
      expect(titles).toContain(r.nextCheckpoint?.title);
    }
  });

  it('required skills compare the current level with the target', () => {
    const m = buildMapModel(diagnosed(), data, today);
    for (const r of m.routes) {
      expect(r.requiredSkills.map((s) => s.target)).toEqual(
        r.route.requiredSkills.map((s) => s.targetLevel),
      );
      for (const s of r.requiredSkills) expect(s.reached).toBe(s.current >= s.target);
    }
  });
});

describe('choosing a route (次の章の選び直し)', () => {
  it('records each choice with the current chapter and an optional reason', () => {
    let s = chooseRoute(diagnosed(), 'deepen', '2026-12-11');
    s = chooseRoute(s, 'sustain', '2026-12-20', '  子育てとの両立を優先したい ');
    expect(s.chosenRouteId).toBe('sustain');
    expect(s.chapterHistory).toEqual([
      {
        date: '2026-12-11',
        lifeStage: sales.answers.lifeStage,
        values: sales.answers.values,
        goal: sales.answers.goal,
        chosenRouteId: 'deepen',
      },
      {
        date: '2026-12-20',
        lifeStage: sales.answers.lifeStage,
        values: sales.answers.values,
        goal: sales.answers.goal,
        chosenRouteId: 'sustain',
        note: '子育てとの両立を優先したい',
      },
    ]);
  });

  it('choosing the route already followed changes nothing', () => {
    const s = chooseRoute(diagnosed(), 'deepen', today);
    expect(chooseRoute(s, 'deepen', today)).toBe(s);
  });

  it('keeps quest records and evidence when the route changes', () => {
    const records = {
      'deepen-1': { status: 'done' as const, checkedSteps: [0], evidence: 'メモ', dueShift: 0 },
    };
    const s = chooseRoute(diagnosed({ questRecords: records }), 'cross', today);
    expect(s.questRecords).toEqual(records);
  });

  it('the map shows the history newest first, with route names', () => {
    let s = chooseRoute(diagnosed(), 'deepen', '2026-12-11');
    s = chooseRoute(s, 'cross', '2026-12-12', '海外案件に挑戦');
    const m = buildMapModel(s, data, today);
    expect(m.history.map((h) => [h.date, h.routeName, h.note])).toEqual([
      ['2026-12-12', must(routes.items.find((r) => r.id === 'cross')).shortName, '海外案件に挑戦'],
      ['2026-12-11', must(routes.items.find((r) => r.id === 'deepen')).shortName, undefined],
    ]);
    expect(m.routes.find((r) => r.isChosen)?.route.id).toBe('cross');
  });
});

describe('status', () => {
  it('the radar has one axis per category: the average current level of its skills', () => {
    const m = buildStatusModel(diagnosed(), data);
    const a = appraise(sales.answers, data);
    expect(m.radar.map((r) => r.label)).toEqual(taxonomy.skillCategories.map((c) => c.radarLabel));
    const domainSkills = taxonomy.skills.filter((s) => s.category === 'domain').map((s) => s.id);
    const levels = a.userSkills.filter((s) => domainSkills.includes(s.skillId));
    const avg = levels.reduce((sum, s) => sum + s.currentLevel, 0) / levels.length;
    expect(m.radar.find((r) => r.categoryId === 'domain')?.value).toBe(Math.round(avg));
  });

  it('every skill carries the five axes, and the top 3 are numbered as in the appraisal', () => {
    const m = buildStatusModel(diagnosed(), data);
    const a = appraise(sales.answers, data);
    expect(m.skills).toHaveLength(taxonomy.skills.length);
    for (const v of m.skills) {
      expect(v.skill.isPlaceholder).toBe(true);
      expect(v.evidenceLabel).not.toBe('');
    }
    const numbered = m.skills
      .filter((v) => v.topRank !== null)
      .sort((x, y) => (x.topRank ?? 0) - (y.topRank ?? 0))
      .map((v) => v.skillId);
    expect(numbered).toEqual(a.topSkillIds);
  });

  it('there is no overall score in the status model', () => {
    const m = buildStatusModel(diagnosed(), data);
    expect(Object.keys(m).sort()).toEqual(['confidence', 'confidenceLabel', 'radar', 'skills']);
  });
});
