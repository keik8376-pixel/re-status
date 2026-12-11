// @vitest-environment node
import { diagnosis, routes, taxonomy } from '../data/index.ts';
import { modelCases } from '../data/modelCases.ts';
import type { Answers } from '../data/schemas.ts';
import { must } from '../test/must.ts';
import {
  appraise,
  confidenceOf,
  investmentPriority,
  routeFits,
  routeProgress,
  appraiseSkills,
  type AppraisalData,
} from './appraisal.ts';

const data: AppraisalData = { taxonomy, diagnosis, routes };

describe('golden: reproduces the prototype for every model case', () => {
  describe.each(modelCases.cases.map((c) => [c.label, c] as const))('%s', (_label, c) => {
    const result = appraise(c.answers, data);

    it.each(c.expected.userSkills.map((s) => [s.skillId, s] as const))(
      'skill %s',
      (skillId, expected) => {
        expect(result.userSkills.find((s) => s.skillId === skillId)).toEqual(expected);
      },
    );

    it('class name, epithet, unique skill, scarcity notes', () => {
      expect(result.className).toBe(c.expected.className);
      expect(result.epithet).toBe(c.expected.epithet);
      expect(result.uniqueSkill).toBe(c.expected.uniqueSkill);
      expect(result.scarcityNotes).toEqual(c.expected.scarcityNotes);
    });

    it('confidence', () => {
      expect(result.confidence).toBe(c.expected.confidence);
      expect(result.confidenceLabel).toBe(c.expected.confidenceLabel);
    });

    it('top skills by investment priority', () => {
      expect(result.topSkillIds).toEqual(c.expected.topSkillIds);
    });

    it('route fits (all factors, in order)', () => {
      expect(result.routeFits).toEqual(c.expected.routeFits);
    });
  });
});

const base: Answers = { ...diagnosis.defaultAnswers };

describe('principles', () => {
  it('never produces an overall score: the result has no single aggregate field', () => {
    const result = appraise(modelCases.cases[0]?.answers ?? base, data);
    expect(Object.keys(result).sort()).toEqual(
      [
        'className',
        'confidence',
        'confidenceLabel',
        'epithet',
        'routeFits',
        'scarcityNotes',
        'topSkillIds',
        'uniqueSkill',
        'userSkills',
      ].sort(),
    );
  });

  it('every estimated skill is flagged as a placeholder with a rationale', () => {
    for (const s of appraiseSkills(base, data)) {
      expect(s.isPlaceholder).toBe(true);
      expect(s.rationale).not.toBe('');
    }
  });

  it('confidence never exceeds the cap while market coefficients are placeholders', () => {
    // With 13 questions the maximum is 34 + 3×9 + 3×3 + 4 = 74, so the cap (75) does not bind today;
    // it only guards future changes to the coefficients.
    const maxed: Answers = {
      ...base,
      evidence: 3,
      strengths: ['domain', 'data', 'ai'],
      years: 'y11',
    };
    expect(confidenceOf(maxed, diagnosis).value).toBeLessThanOrEqual(
      diagnosis.scoring.confidence.cap,
    );
    expect(confidenceOf(maxed, diagnosis).value).toBe(74);
  });

  it('到達度 is measured from a baseline: at or below it 0%, at the target 100%', () => {
    const route = must(routes.items[0]);
    const skills = appraiseSkills(base, data).map((s) => ({ ...s, currentLevel: 30 }));
    expect(routeProgress(route, skills, 30)).toBe(0);
    const atTarget = skills.map((s) => ({
      ...s,
      currentLevel: route.requiredSkills.find((r) => r.skillId === s.skillId)?.targetLevel ?? 0,
    }));
    expect(routeProgress(route, atTarget, 30)).toBe(100);
    // Baseline 0 is the prototype's min(1, current ÷ target).
    const halfway = skills.map((s) => ({ ...s, currentLevel: 40 }));
    const expected = Math.round(
      (route.requiredSkills.reduce((sum, r) => sum + Math.min(1, 40 / r.targetLevel), 0) /
        route.requiredSkills.length) *
        100,
    );
    expect(routeProgress(route, halfway, 0)).toBe(expected);
  });

  it('the route fit keeps the prototype baseline, so the best route of every model case stays', () => {
    expect(diagnosis.scoring.routeProgress.fitBaseline).toBe(0);
    for (const c of modelCases.cases) {
      expect(appraise(c.answers, data).routeFits[0]?.routeId).toBe(
        c.expected.routeFits[0]?.routeId,
      );
    }
  });

  it('each skipped question lowers the confidence, never below the floor', () => {
    const c = diagnosis.scoring.confidence;
    const full = confidenceOf(base, diagnosis).value;
    expect(confidenceOf(base, diagnosis, 0).value).toBe(full);
    expect(confidenceOf(base, diagnosis, 2).value).toBe(full - 2 * c.skip.perSkipped);
    expect(confidenceOf(base, diagnosis, 100).value).toBe(c.skip.min);
    expect(appraise(base, data, 2).confidence).toBe(full - 2 * c.skip.perSkipped);
  });

  it('a low HP lowers feasibility rather than being ignored (rest is a valid answer)', () => {
    const skills = appraiseSkills(base, data);
    const tired = routeFits({ ...base, energy: 20 }, skills, data);
    const rested = routeFits({ ...base, energy: 90 }, skills, data);
    for (const r of tired) {
      const other = rested.find((x) => x.routeId === r.routeId);
      expect(r.feasibility).toBeLessThan(other?.feasibility ?? -1);
    }
  });
});

describe('edge cases', () => {
  it('an empty diagnosis still appraises using skill defaults', () => {
    const result = appraise(base, data);
    expect(result.userSkills).toHaveLength(taxonomy.skills.length);
    expect(result.epithet).toBe(diagnosis.epithetsByGoal['undecided']);
    expect(
      result.routeFits.every((r) => r.valueAlign === diagnosis.scoring.routeFit.valueAlignDefault),
    ).toBe(true);
    expect(
      result.routeFits.every(
        (r) => r.goalMatch === diagnosis.scoring.routeFit.goalMatch.undecidedOrUnset,
      ),
    ).toBe(true);
  });

  it('current levels stay within the clamp even when every bonus stacks', () => {
    const stacked: Answers = {
      ...base,
      occupation: 'engineer',
      years: 'y11',
      strengths: ['data', 'ai', 'numbers'],
      tech: 'build',
      english: 'fluent',
    };
    const { min, max } = diagnosis.scoring.currentLevelClamp;
    for (const s of appraiseSkills(stacked, data)) {
      expect(s.currentLevel).toBeGreaterThanOrEqual(min);
      expect(s.currentLevel).toBeLessThanOrEqual(max);
    }
  });

  it('investment priority guards against a zero learning cost', () => {
    const rule = diagnosis.scoring.investmentPriority;
    const p = investmentPriority(
      { marketTailwind: 100, preference: 100, currentLevel: 0, learningCost: 0 },
      100,
      rule,
    );
    expect(p).toBe(rule.max);
    expect(Number.isFinite(p)).toBe(true);
  });

  it('investment priority is 0 for a skill already at 100', () => {
    const rule = diagnosis.scoring.investmentPriority;
    expect(
      investmentPriority(
        { marketTailwind: 90, preference: 90, currentLevel: 100, learningCost: 50 },
        80,
        rule,
      ),
    ).toBe(0);
  });
});
