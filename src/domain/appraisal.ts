/**
 * これまでの道のり鑑定: answers -> status (skills, class name, confidence, route fits).
 * Pure functions. All coefficients come from data/ (diagnosis.scoring etc.) and are placeholders
 * (isPlaceholder) until real statistics are connected. Reproduces the Muse prototype exactly;
 * see src/domain/appraisal.test.ts (golden tests against data/seed_model_cases.json).
 */
import type { Answers, Diagnosis, RouteId, Routes, Taxonomy } from '../data/schemas.ts';
import { average, clamp, roundHalfUp } from './math.ts';

export interface AppraisalData {
  taxonomy: Taxonomy;
  diagnosis: Diagnosis;
  routes: Routes;
}

export interface UserSkill {
  skillId: string;
  currentLevel: number;
  evidenceStrength: number;
  growthConfidence: 'low' | 'medium' | 'high';
  growthPotential: number;
  isPlaceholder: true;
  learningCost: number;
  marketTailwind: number;
  preference: number;
  rationale: string;
}

export interface RouteFit {
  routeId: RouteId;
  score: number;
  proximity: number;
  valueAlign: number;
  goalMatch: number;
  feasibility: number;
}

/**
 * Skill growth from evidence (docs/21, principle 3): raw gains per skill from quests cleared with
 * evidence, and the placeholder limits (data/evolution.json growth).
 */
export interface EvidenceGrowth {
  gains: ReadonlyMap<string, number>;
  perSkillCap: number;
  ceiling: number;
}

/** A level after evidence: + min(gain, cap), never above the ceiling, never below the appraisal. */
export function grownLevel(
  level: number,
  gain: number,
  growth: Omit<EvidenceGrowth, 'gains'>,
): number {
  if (gain <= 0 || level >= growth.ceiling) return level;
  return Math.min(growth.ceiling, level + Math.min(gain, growth.perSkillCap));
}

export interface Appraisal {
  className: string;
  epithet: string;
  uniqueSkill: string;
  scarcityNotes: string[];
  confidence: number;
  confidenceLabel: string;
  userSkills: UserSkill[];
  topSkillIds: string[];
  routeFits: RouteFit[];
}

const lookup = (table: Record<string, number>, key: string, fallback: number): number =>
  table[key] ?? fallback;

function fill(template: string, a: string, b: string): string {
  return template.replace('{a}', a).replace('{b}', b);
}

/** Skills touched by a list of answers through a mapping table (deduplicated, in first-seen order). */
function mappedSkills(mapping: Record<string, string[]>, answers: readonly string[]): Set<string> {
  return new Set(answers.flatMap((a) => mapping[a] ?? []));
}

/** Current level before rounding, from occupation base + years + strengths + English + tech. */
function rawCurrentLevels(answers: Answers, data: AppraisalData): Map<string, number> {
  const { taxonomy, diagnosis } = data;
  const sc = diagnosis.scoring;
  const occupation = taxonomy.occupations.find((o) => o.id === answers.occupation);
  const levels = new Map<string, number>();
  for (const d of taxonomy.skillDefaults.items) {
    levels.set(d.skillId, occupation?.baseSkillLevels[d.skillId] ?? d.currentLevel);
  }
  const add = (skillId: string, delta: number) =>
    levels.set(skillId, (levels.get(skillId) ?? 0) + delta);

  const yearsBonus = lookup(sc.yearsBonus.byAnswer, answers.years, sc.yearsBonus.default);
  for (const skillId of levels.keys())
    add(skillId, yearsBonus * sc.yearsBonus.currentLevelMultiplier);

  for (const strength of answers.strengths) {
    (diagnosis.mappings.strengthSkills[strength] ?? []).forEach((skillId, i) =>
      add(skillId, i === 0 ? sc.strengthBonus.primary : sc.strengthBonus.secondary),
    );
  }

  const englishLevel = englishLevelOf(answers, diagnosis);
  levels.set('english', Math.max(levels.get('english') ?? 0, englishLevel));
  add(
    'expression',
    Math.max(0, englishLevel - sc.english.expressionBaseline) * sc.english.expressionMultiplier,
  );

  const techBoost = techBoostOf(answers, diagnosis);
  for (const skillId of sc.tech.fullBoostSkillIds) add(skillId, techBoost);
  for (const skillId of sc.tech.partialBoostSkillIds)
    add(skillId, techBoost * sc.tech.partialMultiplier);

  return levels;
}

const englishLevelOf = (answers: Answers, diagnosis: Diagnosis) =>
  lookup(
    diagnosis.scoring.english.levelByAnswer,
    answers.english,
    diagnosis.scoring.english.defaultLevel,
  );
const techBoostOf = (answers: Answers, diagnosis: Diagnosis) =>
  lookup(diagnosis.scoring.tech.boostByAnswer, answers.tech, diagnosis.scoring.tech.defaultBoost);
const studyBonusOf = (answers: Answers, diagnosis: Diagnosis) =>
  lookup(
    diagnosis.scoring.studyBonus.byAnswer,
    answers.studyTime,
    diagnosis.scoring.studyBonus.default,
  );

/** 隣接性: average current level of the adjacent skills (0 when there are none). */
export function adjacency(
  skillId: string,
  levels: ReadonlyMap<string, number>,
  taxonomy: Taxonomy,
): number {
  const skill = taxonomy.skills.find((s) => s.id === skillId);
  const adjacent = (skill?.adjacentSkillIds ?? []).map((id) => levels.get(id) ?? 0);
  return adjacent.length === 0 ? 0 : average(adjacent);
}

/**
 * 投資優先度 (0-100). Not an overall score: it ranks where effort pays off next, per skill.
 * min(max, round(tailwind × adjacency × preference × (100 − current) ÷ max(cost, minRatio) × 100)), factors /100.
 */
export function investmentPriority(
  skill: Pick<UserSkill, 'marketTailwind' | 'preference' | 'currentLevel' | 'learningCost'>,
  adjacencyValue: number,
  rule: Diagnosis['scoring']['investmentPriority'],
): number {
  const value =
    ((skill.marketTailwind / 100) *
      (adjacencyValue / 100) *
      (skill.preference / 100) *
      ((100 - skill.currentLevel) / 100)) /
    Math.max(skill.learningCost / 100, rule.minLearningCostRatio);
  return Math.min(rule.max, roundHalfUp(value * 100));
}

export function appraiseSkills(
  answers: Answers,
  data: AppraisalData,
  growth?: EvidenceGrowth,
): UserSkill[] {
  const { taxonomy, diagnosis } = data;
  const sc = diagnosis.scoring;
  const raw = rawCurrentLevels(answers, data);
  const levels = new Map(
    [...raw].map(([id, v]) => {
      const level = clamp(roundHalfUp(v), sc.currentLevelClamp.min, sc.currentLevelClamp.max);
      return [id, growth ? grownLevel(level, growth.gains.get(id) ?? 0, growth) : level];
    }),
  );

  const strengthSkills = mappedSkills(diagnosis.mappings.strengthSkills, answers.strengths);
  const goalSkills = mappedSkills(
    diagnosis.mappings.goalSkills,
    answers.goal ? [answers.goal] : [],
  );
  const valueSkills = mappedSkills(diagnosis.mappings.valueSkills, answers.values);
  const studyBonus = studyBonusOf(answers, diagnosis);
  const englishLevel = englishLevelOf(answers, diagnosis);
  const techBoost = techBoostOf(answers, diagnosis);

  return taxonomy.skillDefaults.items.map((d) => {
    const currentLevel = levels.get(d.skillId) ?? 0;
    const isStrength = strengthSkills.has(d.skillId);

    const evidenceStrength = isStrength
      ? Math.min(
          sc.evidenceStrength.max,
          answers.evidence + sc.evidenceStrength.strengthSkillOffset,
        )
      : Math.max(
          0,
          answers.evidence + (answers.evidence > 0 ? sc.evidenceStrength.otherSkillOffset : 0),
        );

    const preference = clamp(
      sc.preference.base +
        (isStrength ? sc.preference.strengthSkill : 0) +
        (goalSkills.has(d.skillId) ? sc.preference.goalSkill : 0) +
        (valueSkills.has(d.skillId) ? sc.preference.valueSkill : 0),
      sc.preference.clamp.min,
      sc.preference.clamp.max,
    );

    let learningCost = d.learningCost - studyBonus * sc.studyBonus.learningCostMultiplier;
    if (sc.english.learningCostSkillIds.includes(d.skillId)) {
      learningCost -=
        (englishLevel - sc.english.learningCostBaseline) * sc.english.learningCostMultiplier;
    }
    if (sc.tech.learningCostSkillIds.includes(d.skillId)) {
      learningCost -= techBoost * sc.tech.learningCostMultiplier;
    }

    const gp = sc.growthPotential;
    const growthPotential = clamp(
      roundHalfUp(
        gp.base +
          adjacency(d.skillId, levels, taxonomy) * gp.adjacencyMultiplier +
          studyBonus * gp.studyBonusMultiplier +
          currentLevel * gp.currentLevelMultiplier,
      ),
      gp.clamp.min,
      gp.clamp.max,
    );

    return {
      skillId: d.skillId,
      currentLevel,
      evidenceStrength,
      growthConfidence: sc.templates.growthConfidence,
      growthPotential,
      isPlaceholder: true,
      learningCost: clamp(
        roundHalfUp(learningCost),
        sc.learningCostClamp.min,
        sc.learningCostClamp.max,
      ),
      marketTailwind: d.marketTailwind,
      preference,
      rationale: sc.templates.userSkillRationale,
    };
  });
}

/** Investment priority for every skill, keyed by skill id. */
export function priorities(
  userSkills: readonly UserSkill[],
  data: AppraisalData,
): Map<string, number> {
  const levels = new Map(userSkills.map((s) => [s.skillId, s.currentLevel]));
  return new Map(
    userSkills.map((s) => [
      s.skillId,
      investmentPriority(
        s,
        adjacency(s.skillId, levels, data.taxonomy),
        data.diagnosis.scoring.investmentPriority,
      ),
    ]),
  );
}

/** Highest investment priority first; ties keep the skill order of the taxonomy. */
export function topSkillIds(userSkills: readonly UserSkill[], data: AppraisalData): string[] {
  const p = priorities(userSkills, data);
  return [...userSkills]
    .sort((a, b) => (p.get(b.skillId) ?? 0) - (p.get(a.skillId) ?? 0))
    .slice(0, data.diagnosis.scoring.topSkills.count)
    .map((s) => s.skillId);
}

/**
 * 到達度: average over the route's required skills of clamp((current − baseline) ÷ (target −
 * baseline), 0, 1), as 0-100 (diagnosis.scoring.routeProgress).
 * - On screen: displayBaseline (30), so routes do not all look 70-90% reached right after the
 *   diagnosis (2026-12-11).
 * - Inside the route fit: fitBaseline (0 = the prototype's min(1, current ÷ target)). Using 30
 *   there would change the best route of a model case, so the two are kept apart.
 */
export function routeProgress(
  route: Routes['items'][number],
  userSkills: readonly UserSkill[],
  baseline: number,
): number {
  const level = (id: string) => userSkills.find((s) => s.skillId === id)?.currentLevel ?? 0;
  const share = (current: number, target: number) =>
    target <= baseline
      ? current >= target
        ? 1
        : 0
      : clamp((current - baseline) / (target - baseline), 0, 1);
  return roundHalfUp(
    average(route.requiredSkills.map((r) => share(level(r.skillId), r.targetLevel))) * 100,
  );
}

export function routeFits(
  answers: Answers,
  userSkills: readonly UserSkill[],
  data: AppraisalData,
): RouteFit[] {
  const { diagnosis, routes } = data;
  const rf = diagnosis.scoring.routeFit;
  const studyBonus = studyBonusOf(answers, diagnosis);
  const riskBonus = lookup(rf.riskBonus.byAnswer, answers.risk, rf.riskBonus.default);

  const fits = routes.items.map((route): RouteFit => {
    const proximity = routeProgress(route, userSkills, diagnosis.scoring.routeProgress.fitBaseline);
    const valueAlign =
      answers.values.length === 0
        ? rf.valueAlignDefault
        : roundHalfUp(average(answers.values.map((v) => route.valueAlignmentByValue[v] ?? 0)));
    const goalMatch =
      answers.goal === route.id
        ? rf.goalMatch.sameAsRoute
        : answers.goal === '' || answers.goal === 'undecided'
          ? rf.goalMatch.undecidedOrUnset
          : rf.goalMatch.other;
    const f = rf.feasibility;
    const feasibility = clamp(
      roundHalfUp(
        f.base +
          studyBonus * diagnosis.scoring.studyBonus.feasibilityMultiplier +
          riskBonus +
          (route.lifeStageAdjustments[answers.lifeStage] ?? 0) +
          route.estimatedMonths * f.estimatedMonthsMultiplier +
          (answers.energy - f.energyBaseline) * f.energyMultiplier,
      ),
      f.clamp.min,
      f.clamp.max,
    );
    const w = rf.weights;
    const score = roundHalfUp(
      proximity * w.progress +
        valueAlign * w.valueAlign +
        goalMatch * w.goal +
        feasibility * w.feasibility,
    );
    return { routeId: route.id, score, proximity, valueAlign, goalMatch, feasibility };
  });
  // Highest fit first; ties keep the route order of the data.
  return fits.sort((a, b) => b.score - a.score);
}

/**
 * 確からしさ of the appraisal. Each skipped question lowers it (docs/09 §2.1); the skip
 * coefficient is a placeholder like the rest. With nothing skipped this is the prototype formula.
 */
export function confidenceOf(
  answers: Answers,
  diagnosis: Diagnosis,
  skippedCount = 0,
): { value: number; label: string } {
  const c = diagnosis.scoring.confidence;
  const full = Math.min(
    c.cap,
    c.base +
      answers.evidence * c.perEvidence +
      answers.strengths.length * c.perStrength +
      (answers.years ? c.yearsAnswered : 0),
  );
  const value = Math.max(c.skip.min, full - skippedCount * c.skip.perSkipped);
  const label = c.labels.find((l) => value >= l.min)?.label ?? '';
  return { value, label };
}

/** Skills ordered by current level (desc), ties in taxonomy order. */
function byCurrentLevel(userSkills: readonly UserSkill[]): UserSkill[] {
  return [...userSkills].sort((a, b) => b.currentLevel - a.currentLevel);
}

/**
 * With `growth`, skill values include what evidence added (status, priorities, top skills). The
 * class name and route fits stay on the appraisal as answered, so the best-fit road (which the
 * home follows until a road is chosen) does not shift as quests are cleared.
 */
export function appraise(
  answers: Answers,
  data: AppraisalData,
  skippedCount = 0,
  growth?: EvidenceGrowth,
): Appraisal {
  const { taxonomy, diagnosis } = data;
  const sc = diagnosis.scoring;
  const appraised = appraiseSkills(answers, data);
  const userSkills = growth ? appraiseSkills(answers, data, growth) : appraised;

  const categoryAverages = taxonomy.skillCategories.map((c) => ({
    id: c.id,
    value: average(
      appraised
        .filter((s) => taxonomy.skills.find((k) => k.id === s.skillId)?.category === c.id)
        .map((s) => s.currentLevel),
    ),
  }));
  const [cat1, cat2] = [...categoryAverages].sort((a, b) => b.value - a.value);
  const phrase = (id: string | undefined) =>
    id ? (diagnosis.classPhrasesByCategory[id] ?? '') : '';

  const shortName = (s: UserSkill | undefined) =>
    taxonomy.skills.find((k) => k.id === s?.skillId)?.shortName ?? '';
  const [top1, top2] = byCurrentLevel(appraised);
  const a = shortName(top1);
  const b = shortName(top2);

  const goal = answers.goal || 'undecided';
  const confidence = confidenceOf(answers, diagnosis, skippedCount);

  return {
    className: fill(sc.templates.className, phrase(cat1?.id), phrase(cat2?.id)),
    epithet: diagnosis.epithetsByGoal[goal] ?? '',
    uniqueSkill: fill(sc.templates.uniqueSkill, a, b),
    scarcityNotes: sc.scarcityNoteTemplates.map((t) =>
      t.replace('{現在値1位の短縮名}', a).replace('{現在値2位の短縮名}', b),
    ),
    confidence: confidence.value,
    confidenceLabel: confidence.label,
    userSkills,
    topSkillIds: topSkillIds(userSkills, data),
    routeFits: routeFits(answers, appraised, data),
  };
}
