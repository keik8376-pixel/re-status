// @vitest-environment node
import { diagnosis, evolution, quests, routes, taxonomy } from '../data/index.ts';
import { modelCases } from '../data/modelCases.ts';
import { ROUTE_IDS } from '../data/schemas.ts';
import { must } from '../test/must.ts';
import { appraise, grownLevel } from './appraisal.ts';
import {
  countsAsCleared,
  evidenceGains,
  evolutionOf,
  growthOf,
  stageOfQuest,
  stageThreshold,
  stepEffect,
} from './evolution.ts';
import { emptyRecord, type QuestRecord, type QuestWithRecord } from './quests.ts';

const data = { taxonomy, diagnosis, routes };
const rules = quests.rules;
const route = (id: (typeof ROUTE_IDS)[number]) => must(routes.items.find((r) => r.id === id));
const done = (evidence = '記録あり'): QuestRecord => ({
  ...emptyRecord(),
  status: 'done',
  evidence,
  completedAt: '2026-12-11',
});
const chainOf = (
  id: (typeof ROUTE_IDS)[number],
  record: (i: number) => QuestRecord = () => emptyRecord(),
): QuestWithRecord[] => quests.chains[id].map((quest, i) => ({ quest, record: record(i) }));
const levelsOf = (skills: { skillId: string; currentLevel: number }[]) =>
  new Map(skills.map((s) => [s.skillId, s.currentLevel]));

describe('evolution data', () => {
  it('every road has three named stages (English + Japanese) and an emblem', () => {
    for (const id of ROUTE_IDS) {
      const r = evolution.routes[id];
      expect(r.stages).toHaveLength(3);
      for (const s of r.stages) {
        expect(s.nameEn).toMatch(/^[A-Z ]+$/);
        expect(s.nameJa).not.toBe('');
      }
    }
  });

  it('the final stage is framed as a goal, never a promise', () => {
    expect(evolution.framing.finalLabel).toBe('目指す姿');
    expect(evolution.framing.notice).toMatch(/約束するものではありません/);
  });

  it('each road chain splits 3 / 4 / 1 over the three paths', () => {
    for (const id of ROUTE_IDS) {
      const stages = quests.chains[id].map((q) => stageOfQuest(q, evolution.gates));
      expect([1, 2, 3].map((s) => stages.filter((x) => x === s).length)).toEqual([3, 4, 1]);
    }
  });
});

describe('skill growth from evidence', () => {
  it('only quests cleared with evidence add, by horizon; rest adds nothing', () => {
    const chain = chainOf('multiply', (i) =>
      i === 0 ? done() : i === 1 ? done('') : emptyRecord(),
    );
    const gains = evidenceGains(chain, rules, evolution.growth);
    const first = must(chain[0]).quest;
    for (const s of first.skillIds)
      expect(gains.get(s)).toBe(evolution.growth.gainByHorizon.weekly);
    // the second was marked done without evidence: it counts for nothing
    expect(countsAsCleared(must(chain[1]).quest, must(chain[1]).record, rules)).toBe(false);
    const rest = {
      quest: must(quests.chains.common.find((q) => q.horizon === 'rest')),
      record: done(''),
    };
    expect(evidenceGains([rest], rules, evolution.growth).size).toBe(0);
    expect(countsAsCleared(rest.quest, rest.record, rules)).toBe(true);
  });

  it('caps the total gain per skill and the value, and never lowers the appraisal', () => {
    const g = { perSkillCap: 30, ceiling: 85 };
    expect(grownLevel(50, 10, g)).toBe(60);
    expect(grownLevel(50, 100, g)).toBe(80);
    expect(grownLevel(70, 100, g)).toBe(85);
    expect(grownLevel(90, 100, g)).toBe(90);
    expect(grownLevel(50, 0, g)).toBe(50);
  });

  it('the appraisal golden values are unchanged without evidence', () => {
    for (const c of modelCases.cases) {
      const plain = appraise(c.answers, data);
      const none = appraise(c.answers, data, 0, growthOf([], rules, evolution.growth));
      expect(none).toEqual(plain);
    }
  });

  it('growth changes skill values but not the class or the best-fit road', () => {
    const sales = must(modelCases.cases.find((c) => c.id === 'sales'));
    const chain = chainOf('multiply', () => done());
    const before = appraise(sales.answers, data);
    const after = appraise(sales.answers, data, 0, growthOf(chain, rules, evolution.growth));
    const ai = (a: typeof before) =>
      must(a.userSkills.find((s) => s.skillId === 'ai')).currentLevel;
    expect(ai(after)).toBeGreaterThan(ai(before));
    expect(after.className).toBe(before.className);
    expect(after.routeFits).toEqual(before.routeFits);
  });
});

describe('evolution gates', () => {
  it('thresholds run from the baseline to the target', () => {
    expect(stageThreshold(70, 0.34, 30)).toBe(44);
    expect(stageThreshold(70, 0.67, 30)).toBe(57);
    expect(stageThreshold(70, 1, 30)).toBe(70);
    expect(stageThreshold(25, 0.34, 30)).toBe(25);
  });

  it('with nothing cleared the user stands at stage 0 and the next gate is 第1進化', () => {
    const sales = must(modelCases.cases.find((c) => c.id === 'sales'));
    const a = appraise(sales.answers, data);
    const s = evolutionOf(
      route('multiply'),
      chainOf('multiply'),
      levelsOf(a.userSkills),
      evolution,
      rules,
    );
    expect(s.reached).toBe(0);
    expect(s.next?.stage).toBe(1);
    expect(s.next?.nameEn).toBe('HYBRID');
    expect(s.next?.clearsDone).toBe(0);
    expect(s.next?.clearsNeeded).toBe(2);
  });

  it('clearing a whole chain with evidence reaches at least 第1進化 on every road for every model case, in order', () => {
    for (const c of modelCases.cases) {
      for (const id of ROUTE_IDS) {
        const chain = chainOf(id, () => done());
        const a = appraise(c.answers, data, 0, growthOf(chain, rules, evolution.growth));
        const s = evolutionOf(route(id), chain, levelsOf(a.userSkills), evolution, rules);
        expect(s.reached, `${c.id} ${id}`).toBeGreaterThanOrEqual(1);
        expect(s.gates.slice(0, s.reached).every((g) => g.met)).toBe(true);
        for (const g of s.gates)
          expect(g.clearsDone).toBe(g.clearsNeeded >= 1 ? g.questIds.length : 0);
      }
    }
  });

  it('skills alone never evolve: without clears the stage stays at 0 even with high skills', () => {
    const high = new Map(route('deepen').requiredSkills.map((r) => [r.skillId, 100]));
    const s = evolutionOf(route('deepen'), chainOf('deepen'), high, evolution, rules);
    expect(s.reached).toBe(0);
    expect(s.gates.every((g) => g.skills.every((k) => k.met))).toBe(true);
  });

  it('a step shows the gate it belongs to and what it would raise', () => {
    const sales = must(modelCases.cases.find((c) => c.id === 'sales'));
    const chain = chainOf('multiply');
    const growth = growthOf(chain, rules, evolution.growth);
    const appraised = levelsOf(appraise(sales.answers, data).userSkills);
    const s = evolutionOf(route('multiply'), chain, appraised, evolution, rules);
    const q = must(chain[0]).quest;
    const e = stepEffect(q, s, appraised, growth, evolution, rules);
    expect(e.gate?.stage).toBe(1);
    expect(e.clearsLeft).toBe(2);
    for (const k of e.skills) expect(k.to - k.from).toBe(evolution.growth.gainByHorizon[q.horizon]);
  });
});
