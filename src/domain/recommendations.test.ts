// @vitest-environment node
import { diagnosis, quests, routes, taxonomy } from '../data/index.ts';
import { catalog } from '../data/catalog.ts';
import { modelCases } from '../data/modelCases.ts';
import { appraise, priorities, type AppraisalData } from './appraisal.ts';
import {
  diagnosisPicks,
  libraryTopPicks,
  questFromItem,
  rankCatalog,
  scoreItem,
  targetRouteId,
  type RecommendationContext,
} from './recommendations.ts';
import { questSchema } from '../data/schemas.ts';

const data: AppraisalData = { taxonomy, diagnosis, routes };

function contextFor(
  caseId: string,
  chosen: RecommendationContext['chosenRouteId'] = null,
): RecommendationContext {
  const c = modelCases.cases.find((m) => m.id === caseId);
  if (!c) throw new Error(caseId);
  const result = appraise(c.answers, data);
  return {
    answers: c.answers,
    userSkills: result.userSkills,
    routeFits: result.routeFits,
    topSkillIds: result.topSkillIds,
    priorities: priorities(result.userSkills, data),
    chosenRouteId: chosen,
    routes,
  };
}

const item = (id: string) => {
  const found = catalog.items.find((i) => i.id === id);
  if (!found) throw new Error(id);
  return found;
};

describe('target route', () => {
  it('is the chosen route, else the best fit', () => {
    const ctx = contextFor('sales');
    expect(targetRouteId(ctx)).toBe('multiply');
    expect(targetRouteId({ ...ctx, chosenRouteId: 'sustain' })).toBe('sustain');
  });
});

describe('scoring rules (hand-computed)', () => {
  it('G検定 for the sales model case', () => {
    const ctx = contextFor('sales');
    const g = item('cred-g-kentei');
    const { score, reasons } = scoreItem(g, ctx, catalog);
    // Recompute independently from the rules in catalog.scoring.
    const s = catalog.scoring;
    let expected = s.baseScore;
    expected += g.routeIds.includes('multiply') ? s.targetRoute.inRoute : 0;
    for (const skillId of g.skillIds) {
      const rank = ctx.topSkillIds.indexOf(skillId) + 1;
      if (rank > 0) expected += s.perSkill.topRankBase - rank * s.perSkill.topRankStep;
      const req = routes.items
        .find((r) => r.id === 'multiply')
        ?.requiredSkills.find((r) => r.skillId === skillId);
      const cur = ctx.userSkills.find((u) => u.skillId === skillId)?.currentLevel ?? 0;
      if (req && req.targetLevel - cur >= s.perSkill.gapThreshold) {
        expected += Math.min(s.perSkill.gapMax, (req.targetLevel - cur) * s.perSkill.gapMultiplier);
      }
      expected += Math.round((ctx.priorities.get(skillId) ?? 0) * s.perSkill.priorityMultiplier);
    }
    if (g.occupations.includes('sales')) expected += s.occupationAffinity.bonus;
    if (g.routeIds.includes('multiply')) expected += s.values.bonus; // income × multiply
    if (g.skillIds.some((id) => s.tech.skillIds.includes(id))) expected += s.tech.bonus; // tech=use
    expect(score).toBe(Math.max(1, Math.round(expected)));
    expect(reasons.length).toBeLessThanOrEqual(s.reasonsMax);
    expect(reasons[0]?.code).toBe('targetRoute');
  });

  it('heavy items are pushed down for a tired user in a demanding life stage', () => {
    const ctx = contextFor('medical');
    const heavy = item('cred-shindanshi');
    const tired = { ...ctx, answers: { ...ctx.answers, energy: 30 } };
    const a = scoreItem(heavy, ctx, catalog).score;
    const b = scoreItem(heavy, tired, catalog).score;
    expect(b).toBeLessThan(a);
  });

  it('the score never drops below the minimum', () => {
    const ctx = contextFor('medical');
    for (const i of catalog.items) {
      expect(scoreItem(i, ctx, catalog).score).toBeGreaterThanOrEqual(
        catalog.scoring.finalScore.min,
      );
    }
  });

  it('only positive reasons are shown', () => {
    const ctx = contextFor('medical');
    for (const i of catalog.items) {
      for (const r of scoreItem(i, ctx, catalog).reasons) expect(r.points).toBeGreaterThan(0);
    }
  });
});

describe('ranking', () => {
  const ranked = rankCatalog(catalog, contextFor('engineer'));

  it('ranks every item, best first, with the best at 100', () => {
    expect(ranked).toHaveLength(catalog.items.length);
    expect(ranked[0]?.relativeScore).toBe(100);
    const scores = ranked.map((r) => r.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('changes with the chosen route (the user can change direction at any time)', () => {
    const cross = rankCatalog(catalog, contextFor('engineer', 'cross'))
      .slice(0, 5)
      .map((r) => r.item.id);
    const sustain = rankCatalog(catalog, contextFor('engineer', 'sustain'))
      .slice(0, 5)
      .map((r) => r.item.id);
    expect(cross).not.toEqual(sustain);
  });

  it('library picks: one per kind plus the best remaining item', () => {
    const picks = libraryTopPicks(ranked, catalog);
    expect(picks).toHaveLength(5);
    expect(new Set(picks.map((p) => p.item.kind))).toEqual(
      new Set(['book', 'credential', 'course', 'community']),
    );
  });

  it('diagnosis picks: best book, credential and community', () => {
    expect(diagnosisPicks(ranked).map((p) => p.item.kind)).toEqual([
      'book',
      'credential',
      'community',
    ]);
  });
});

describe('quest from a catalog item', () => {
  it('produces a valid quest with the official link in its first step', () => {
    const book = item('book-issue');
    const quest = questFromItem(book, 'deepen', catalog);
    expect(questSchema.parse(quest)).toEqual(quest);
    expect(quest.routeId).toBe('deepen');
    expect(quest.title).toContain(book.name);
    expect(quest.steps[0]).toContain(book.link.url);
    expect(quests.sources.map((s) => s.id)).toContain(quest.sourceId);
  });

  it('falls back to the item route when the chosen route is not covered', () => {
    const book = item('book-issue');
    expect(questFromItem(book, 'cross', catalog).routeId).toBe(book.routeIds[0]);
  });
});
