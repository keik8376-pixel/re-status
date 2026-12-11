/**
 * Zod schemas for the v0.4 data files in data/ (migrated from data/prototype_export.json).
 * User-facing files use strict objects so a typo or stray field fails validation.
 * Every coefficient group that is not backed by real statistics carries `isPlaceholder: true`
 * (CLAUDE.md principles 6・7).
 */
import { z } from 'zod';

const id = z.string().min(1);
const text = z.string().min(1);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const score100 = z.number().min(0).max(100);
const range = z.strictObject({ min: z.number(), max: z.number() });
const url = z.url({ protocol: /^https$/ });

export const ROUTE_IDS = ['deepen', 'multiply', 'expand', 'cross', 'sustain'] as const;
export const routeId = z.enum(ROUTE_IDS);
export const HORIZON_IDS = ['daily', 'weekly', 'monthly', 'quarterly90', 'boss', 'rest'] as const;
export const horizonId = z.enum(HORIZON_IDS);
export const CATALOG_KINDS = ['book', 'credential', 'course', 'community'] as const;
export const catalogKind = z.enum(CATALOG_KINDS);

const provenance = {
  source: z.literal('data/prototype_export.json'),
  exportedAt: z.string(),
  exportSchemaVersion: z.literal(1),
  migratedAt: isoDate,
  version: z.literal('0.4'),
};
const meta = <T extends z.ZodRawShape = Record<never, never>>(extra?: T) =>
  z.strictObject({ ...provenance, ...(extra ?? ({} as T)) });

// ---------- taxonomy ----------
export const taxonomySchema = z.strictObject({
  meta: meta({ note: text }),
  skillCategories: z.array(z.strictObject({ id, label: text, radarLabel: text })),
  skills: z.array(
    z.strictObject({
      id,
      name: text,
      shortName: text,
      category: id,
      adjacentSkillIds: z.array(id),
      treePosition: z.strictObject({ x: score100, y: score100 }),
    }),
  ),
  treeEdges: z.array(z.strictObject({ from: id, to: id })),
  evidenceLevels: z.array(z.strictObject({ level: z.int().min(0).max(4), label: text })),
  rankThresholds: z.array(z.strictObject({ rank: text, minLevel: score100 })),
  skillDefaults: z.strictObject({
    isPlaceholder: z.literal(true),
    sourceId: z.null(),
    note: text,
    items: z.array(
      z.strictObject({
        skillId: id,
        currentLevel: score100,
        evidenceStrength: z.int().min(0).max(4),
        growthPotential: score100,
        growthConfidence: z.enum(['low', 'medium', 'high']),
        learningCost: score100,
        marketTailwind: score100,
        preference: score100,
      }),
    ),
  }),
  occupations: z.array(
    z.strictObject({ id, label: text, desc: text, baseSkillLevels: z.record(id, score100) }),
  ),
  occupationsNote: text,
  formulas: z.strictObject({ adjacency: text, investmentPriority: text, growthPotential: text }),
});

// ---------- diagnosis ----------
const option = z.strictObject({
  value: z.union([z.string(), z.number()]),
  label: text,
  desc: text.optional(),
});
const byAnswer = z.record(z.string(), z.number());

export const answersSchema = z.strictObject({
  occupation: z.string(),
  years: z.string(),
  strengths: z.array(z.string()),
  evidence: z.int().min(0).max(3),
  dissatisfaction: z.array(z.string()),
  values: z.array(z.string()),
  lifeStage: z.string(),
  goal: z.string(),
  studyTime: z.string(),
  english: z.string(),
  tech: z.string(),
  risk: z.string(),
  energy: score100,
});

export const diagnosisSchema = z.strictObject({
  meta: meta(),
  title: text,
  premise: text,
  questions: z.array(
    z.strictObject({
      order: z.int().positive(),
      id: z.enum(Object.keys(answersSchema.shape) as [string, ...string[]]),
      kind: z.enum(['single', 'multi', 'evidence', 'energy']),
      max: z.int().positive().optional(),
      title: text,
      subtitle: text,
      options: z.array(option),
    }),
  ),
  defaultAnswers: answersSchema,
  labels: z.strictObject({
    lifeStage: z.record(id, text),
    values: z.record(id, text),
    goal: z.record(id, text),
    dissatisfaction: z.record(id, text),
  }),
  legacyGoalMapping: z.record(id, id),
  mappings: z.strictObject({
    strengthSkills: z.record(id, z.array(id)),
    goalSkills: z.record(id, z.array(id)),
    valueSkills: z.record(id, z.array(id)),
  }),
  classPhrasesByCategory: z.record(id, text),
  epithetsByGoal: z.record(id, text),
  firstQuestsBySkill: z.record(
    id,
    z.strictObject({ title: text, evidence: text, horizon: horizonId }),
  ),
  scoring: z.strictObject({
    isPlaceholder: z.literal(true),
    note: text,
    yearsBonus: z.strictObject({
      byAnswer,
      default: z.number(),
      currentLevelMultiplier: z.number(),
      rule: text,
    }),
    studyBonus: z.strictObject({
      byAnswer,
      default: z.number(),
      learningCostMultiplier: z.number(),
      growthPotentialMultiplier: z.number(),
      feasibilityMultiplier: z.number(),
      rules: z.array(text),
    }),
    english: z.strictObject({
      levelByAnswer: byAnswer,
      defaultLevel: z.number(),
      expressionBaseline: z.number(),
      expressionMultiplier: z.number(),
      learningCostBaseline: z.number(),
      learningCostMultiplier: z.number(),
      learningCostSkillIds: z.array(id),
      rules: z.array(text),
    }),
    tech: z.strictObject({
      boostByAnswer: byAnswer,
      defaultBoost: z.number(),
      fullBoostSkillIds: z.array(id),
      partialBoostSkillIds: z.array(id),
      partialMultiplier: z.number(),
      learningCostSkillIds: z.array(id),
      learningCostMultiplier: z.number(),
      rules: z.array(text),
    }),
    strengthBonus: z.strictObject({ primary: z.number(), secondary: z.number(), rule: text }),
    currentLevelClamp: range,
    preference: z.strictObject({
      base: z.number(),
      strengthSkill: z.number(),
      goalSkill: z.number(),
      valueSkill: z.number(),
      clamp: range,
      rule: text,
    }),
    learningCostClamp: range,
    evidenceStrength: z.strictObject({
      strengthSkillOffset: z.int(),
      otherSkillOffset: z.int(),
      max: z.int(),
      rule: text,
    }),
    growthPotential: z.strictObject({
      base: z.number(),
      adjacencyMultiplier: z.number(),
      studyBonusMultiplier: z.number(),
      currentLevelMultiplier: z.number(),
      clamp: range,
      rule: text,
    }),
    investmentPriority: z.strictObject({
      minLearningCostRatio: z.number().positive(),
      max: z.number(),
      rule: text,
    }),
    className: z.strictObject({ topCategories: z.int().positive(), rule: text }),
    uniqueSkill: z.strictObject({ topSkills: z.int().positive(), rule: text }),
    scarcityNoteTemplates: z.array(text),
    templates: z.strictObject({
      className: text,
      uniqueSkill: text,
      userSkillRationale: text,
      growthConfidence: z.enum(['low', 'medium', 'high']),
      note: text,
    }),
    topSkills: z.strictObject({ count: z.int().positive(), rule: text }),
    routeProgress: z.strictObject({
      /** Baseline of the 到達度 shown on screen: levels at or below it count as 0%. */
      displayBaseline: z.number().min(0).max(99),
      displayRule: text,
      /** Baseline used inside the route fit (0 = the prototype's min(1, current ÷ target)). */
      fitBaseline: z.number().min(0).max(99),
      fitRule: text,
      note: text,
    }),
    routeFit: z.strictObject({
      weights: z.strictObject({
        progress: z.number(),
        valueAlign: z.number(),
        goal: z.number(),
        feasibility: z.number(),
      }),
      valueAlignDefault: z.number(),
      goalMatch: z.strictObject({
        sameAsRoute: z.number(),
        undecidedOrUnset: z.number(),
        other: z.number(),
      }),
      feasibility: z.strictObject({
        base: z.number(),
        estimatedMonthsMultiplier: z.number(),
        energyBaseline: z.number(),
        energyMultiplier: z.number(),
        clamp: range,
        rule: text,
      }),
      riskBonus: z.strictObject({ byAnswer, default: z.number() }),
      rule: text,
      valueAlignRule: text,
    }),
    confidence: z.strictObject({
      base: z.number(),
      perEvidence: z.number(),
      perStrength: z.number(),
      yearsAnswered: z.number(),
      cap: z.number(),
      labels: z.array(z.strictObject({ min: z.number(), label: text })),
      rule: text,
      capNote: text,
      skip: z.strictObject({
        perSkipped: z.number().nonnegative(),
        min: z.number(),
        rule: text,
        note: text,
      }),
    }),
  }),
});

// ---------- routes ----------
export const routesSchema = z.strictObject({
  meta: meta({ note: text }),
  items: z.array(
    z.strictObject({
      id: routeId,
      name: text,
      shortName: text,
      subtitle: text,
      description: text,
      estimatedMonths: z.int().positive(),
      freedomScore: score100,
      requiredSkills: z.array(z.strictObject({ skillId: id, targetLevel: score100 })).min(1),
      unlockConditions: z.array(text),
      risks: z.array(text),
      gains: z.array(text),
      // Income is deliberately not given as numbers until real data is connected (principle 6).
      incomeRange: z.strictObject({
        currency: z.string(),
        isPlaceholder: z.literal(true),
        min: z.null(),
        max: z.null(),
        note: text,
      }),
      valueAlignmentByValue: z.record(id, score100),
      lifeStageAdjustments: z.record(id, z.number()),
      isPlaceholder: z.literal(true),
    }),
  ),
});

// ---------- quests ----------
export const questSchema = z.strictObject({
  id,
  routeId: routeId.nullable(),
  category: id,
  horizon: horizonId,
  dueInDays: z.int().positive(),
  title: text,
  skillIds: z.array(id),
  effort: text,
  doneWhen: text,
  steps: z.array(text).min(1),
  why: text,
  sourceId: id,
  evidenceRequired: text,
});

export const questsSchema = z.strictObject({
  meta: meta(),
  categories: z.array(z.strictObject({ id, label: text, blurb: text })),
  horizons: z.array(
    z.strictObject({
      id: horizonId,
      label: text,
      exp: z.int().nonnegative(),
      difficultyStars: z.int().min(1).max(5),
    }),
  ),
  phases: z.array(
    z.strictObject({
      key: id,
      label: text,
      maxDays: z.int().positive().nullable(),
      maxDaysNote: z.string().nullable(),
    }),
  ),
  sources: z.array(z.strictObject({ id, label: text, url, note: text, strength: text })),
  chains: z.strictObject({
    deepen: z.array(questSchema),
    multiply: z.array(questSchema),
    expand: z.array(questSchema),
    cross: z.array(questSchema),
    sustain: z.array(questSchema),
    common: z.array(questSchema),
  }),
  rules: z.strictObject({
    chainRhythm: text,
    deadline: text,
    extension: z.strictObject({ days: z.int().positive(), rule: text }),
    progress: text,
    clearCondition: z.strictObject({ evidenceExemptCategories: z.array(id), rule: text }),
    exp: text,
    dismiss: text,
    routeProgress: z.strictObject({ nextActionsMax: z.int().positive(), rule: text }),
    customQuest: z.strictObject({
      formDefaults: z.strictObject({ category: id, dueInDays: z.int().positive(), skillId: id }),
      dueDayOptions: z.array(z.int().positive()),
      horizonByMaxDueDays: z.array(
        z.strictObject({ maxDays: z.int().positive().nullable(), horizon: horizonId }),
      ),
      horizonRule: text,
      defaults: z.strictObject({
        evidenceRequired: text,
        effort: text,
        doneWhen: text,
        steps: z.array(text),
        why: text,
        sourceId: id,
      }),
    }),
    notes: z.array(text),
  }),
});

// ---------- catalog ----------
export const catalogItemSchema = z.strictObject({
  id,
  kind: catalogKind,
  name: text,
  by: text,
  summary: text,
  skillIds: z.array(id).min(1),
  routeIds: z.array(routeId).min(1),
  occupations: z.array(id),
  level: text,
  effort: text,
  heavy: z.boolean(),
  firstStep: text,
  link: z.strictObject({
    url,
    label: text,
    isOfficial: z.boolean(),
    linkType: z.string().optional(),
    checkedAt: text,
  }),
});

const ruled = <T extends z.ZodRawShape>(shape: T) => z.strictObject({ ...shape, rule: text });

export const catalogSchema = z.strictObject({
  meta: meta({
    count: z.int().positive(),
    byKind: z.record(catalogKind, z.int().nonnegative()),
    linkCheckedPeriod: text,
    linkPolicy: text,
    excludedVolatileData: text,
    affiliate: text,
    evidenceLabel: text,
  }),
  kinds: z.array(z.strictObject({ id: catalogKind, label: text, blurb: text })),
  items: z.array(catalogItemSchema),
  linkCheckedAtNote: text,
  scoring: z.strictObject({
    isPlaceholder: z.literal(true),
    note: text,
    baseScore: z.number(),
    targetRoute: ruled({
      inRoute: z.number(),
      fallbackFitThreshold: z.number(),
      fallbackBonus: z.number(),
    }),
    goalRoute: ruled({ bonus: z.number() }),
    perSkill: z.strictObject({
      topRankBase: z.number(),
      topRankStep: z.number(),
      gapThreshold: z.number(),
      gapMultiplier: z.number(),
      gapMax: z.number(),
      priorityMultiplier: z.number(),
      rules: z.array(text),
    }),
    occupationAffinity: ruled({ bonus: z.number() }),
    values: z.strictObject({
      bonus: z.number(),
      pairs: z.array(
        z.strictObject({ value: id, routeId: routeId.optional(), kind: catalogKind.optional() }),
      ),
      rules: z.array(text),
    }),
    english: ruled({
      bonusAnswers: z.array(id),
      bonus: z.number(),
      penaltyAnswers: z.array(id),
      penalty: z.number(),
    }),
    tech: ruled({
      skillIds: z.array(id),
      bonusAnswers: z.array(id),
      bonus: z.number(),
      penaltyAnswers: z.array(id),
      penaltyLevelKeyword: text,
      penalty: z.number(),
    }),
    lifeLoad: ruled({
      lifeStages: z.array(id),
      heavyPenalty: z.number(),
      sustainBonus: z.number(),
    }),
    lowTime: ruled({ answers: z.array(z.string()), heavyPenalty: z.number() }),
    risk: ruled({ answers: z.array(id), kind: catalogKind, bonus: z.number() }),
    energy: ruled({ threshold: z.number(), heavyPenalty: z.number() }),
    finalScore: ruled({ min: z.number() }),
    relativeScore: text,
    fallbackReason: text,
    reasonsMax: z.int().positive(),
  }),
  presentation: z.strictObject({ libraryTopPicks: text, diagnosisPicks: text }),
  questConversion: z.strictObject({
    note: text,
    titleByKind: z.record(catalogKind, text),
    dueByKind: z.record(
      catalogKind,
      z.strictObject({ horizon: horizonId, dueInDays: z.int().positive() }),
    ),
    dueRule: text,
    categoryByKind: z.record(catalogKind, id),
    routeRule: text,
    steps: z.array(text),
    doneWhenByKind: z.record(catalogKind, text),
    evidenceByKind: z.record(catalogKind, text),
    sourceIdByKind: z.record(catalogKind, id),
  }),
});

// ---------- world ----------
export const worldSchema = z.strictObject({
  meta: meta(),
  displayRule: text,
  items: z.array(
    z.strictObject({
      id,
      date: isoDate,
      title: text,
      summary: text,
      sourceUrl: url,
      affectedSkillIds: z.array(id),
      impact: z.enum(['positive', 'negative', 'neutral']),
      note: text,
      /** One line on why it matters to the reader (docs/20 画面表示案). */
      relation: text,
      /** Publisher and document title, shown with the link. */
      sourceName: text,
      /** Only primary sources are shown to users (world.displayRule). */
      isPrimarySource: z.boolean(),
      sourceKind: text,
      /** When the link and content were last checked; recheck quarterly (docs/20). */
      checkedAt: isoDate,
    }),
  ),
  impactLabels: z.partialRecord(z.enum(['positive', 'negative', 'neutral']), text),
  relevance: z.strictObject({
    topSkillWeight: z.number(),
    routeSkillWeight: z.number(),
    labels: z.array(z.strictObject({ min: z.number(), label: text })),
    filters: z.array(
      z.strictObject({ key: z.enum(['relevant', 'all', 'buff']), label: text, rule: text }),
    ),
    rule: text,
    sortRule: text,
    labelRule: text,
  }),
  notes: z.array(text),
});

// ---------- gamification ----------
export const BADGE_METRICS = [
  'checkinTotal',
  'streak',
  'clearedCount',
  'chosenRoute',
  'savedCount',
] as const;

export const gamificationSchema = z.strictObject({
  meta: meta(),
  levelNote: text,
  checkinExpPerDay: z.int().nonnegative(),
  hp: z.strictObject({
    default: score100,
    choices: z.array(z.strictObject({ value: score100, label: text })),
    displayThresholds: z.array(z.strictObject({ min: score100, label: text })),
    restPriorityBelow: score100,
    rule: text,
  }),
  streak: z.strictObject({
    graceDays: z.int().nonnegative(),
    graceRecoveryDays: z.int().positive(),
    rules: z.array(text),
  }),
  levels: z.array(
    z.strictObject({ level: z.int().positive(), title: text, expThreshold: z.int().nonnegative() }),
  ),
  badges: z.array(
    z.strictObject({
      name: text,
      condition: text,
      metric: z.enum(BADGE_METRICS),
      threshold: z.int().positive(),
    }),
  ),
  badgeMetrics: z.record(z.enum(BADGE_METRICS), text),
  rejectedMechanics: z.array(text),
});

// ---------- model cases ----------
const userSkillSchema = z.strictObject({
  skillId: id,
  currentLevel: score100,
  evidenceStrength: z.int().min(0).max(4),
  growthConfidence: z.enum(['low', 'medium', 'high']),
  growthPotential: score100,
  isPlaceholder: z.literal(true),
  learningCost: score100,
  marketTailwind: score100,
  preference: score100,
  rationale: text,
});

export const modelCasesSchema = z.strictObject({
  meta: meta({ isPlaceholder: z.literal(true), note: text }),
  cases: z.array(
    z.strictObject({
      id,
      label: text,
      answers: answersSchema,
      expected: z.strictObject({
        className: text,
        epithet: text,
        uniqueSkill: text,
        scarcityNotes: z.array(text),
        confidence: score100,
        confidenceLabel: text,
        userSkills: z.array(userSkillSchema),
        topSkillIds: z.array(id),
        routeFits: z.array(
          z.strictObject({
            routeId,
            score: score100,
            proximity: score100,
            valueAlign: score100,
            goalMatch: score100,
            feasibility: score100,
          }),
        ),
      }),
    }),
  ),
});

// ---------- evolution (docs/21) ----------
export const EMBLEMS = ['crystal', 'flask', 'banner', 'compass', 'tree'] as const;
const stageName = z.strictObject({ nameEn: text, nameJa: text });
export const evolutionSchema = z.strictObject({
  meta: z.strictObject({
    source: text,
    createdAt: isoDate,
    version: text,
    isPlaceholder: z.literal(true),
    note: text,
  }),
  framing: z.strictObject({ finalLabel: text, notice: text }),
  gates: z.strictObject({
    /** Skill thresholds start from here (same idea as the map's display baseline). */
    baseline: z.number(),
    stages: z
      .array(
        z.strictObject({
          stage: z.union([z.literal(1), z.literal(2), z.literal(3)]),
          label: text,
          pathLabel: text,
          /** Chain quests whose dueInDays is at most this (and above the previous stage's) belong here. */
          maxDueInDays: z.int().positive().nullable(),
          clearsNeeded: z.int().positive(),
          skillFraction: z.number().gt(0).max(1),
        }),
      )
      .length(3),
    rule: text,
  }),
  growth: z.strictObject({
    isPlaceholder: z.literal(true),
    gainByHorizon: z.partialRecord(horizonId, z.number().nonnegative()),
    perSkillCap: z.number().nonnegative(),
    ceiling: z.number().max(100),
    rule: text,
  }),
  routes: z.record(
    routeId,
    z.strictObject({ emblem: z.enum(EMBLEMS), stages: z.tuple([stageName, stageName, stageName]) }),
  ),
});

// ---------- data source ledger ----------
export const ledgerSchema = z.strictObject({
  meta: meta(),
  /** The one wording for how career data is collected (docs/20). */
  collectionPolicy: text,
  pipeline: z.array(z.strictObject({ title: text, body: text, status: text })),
  sources: z.array(
    z.strictObject({
      name: text,
      population: text,
      sampleSize: text,
      method: text,
      updatedAt: text,
      sourceUrl: url.optional(),
    }),
  ),
  notes: z.array(text),
});

// ---------- developer-only ----------
const devMeta = meta({ audience: z.literal('developer') });
const titledBody = z.strictObject({ title: text, body: text });
const fivePoint = z.number().int().min(1).max(5);
export const devBusinessSchema = z.looseObject({
  meta: devMeta,
  framework: z.array(titledBody),
  revenueOptions: z.array(
    z.strictObject({
      id,
      name: text,
      payer: text,
      unit: text,
      /** Hypotheses on a 5-point scale, not measurements. */
      fit: fivePoint,
      alignment: fivePoint,
      fitLabel: text,
      alignmentLabel: text,
      phase: text,
      verdict: text,
      risk: text,
    }),
  ),
  phases: z.array(z.strictObject({ phase: text, title: text, body: text, kpi: text })),
  defaultSelectedIds: z.array(id),
  portfolioRules: z.array(text),
  principles: z.array(text),
});
export const devRisksSchema = z.looseObject({
  meta: devMeta,
  disclaimer: text,
  categories: z.array(z.strictObject({ id, label: text })),
  principles: z.array(titledBody),
  // 8 of 19 items have no source in the export (reported 2026-12-11); add sources, never invent them.
  items: z.array(
    z.strictObject({
      id,
      category: id,
      title: text,
      severity: z.enum(['高', '中', '低']),
      timing: text,
      issue: text,
      impact: text,
      measures: z.array(text),
      residual: text.optional(),
      sourceLabel: text.optional(),
      sourceUrl: url.optional(),
    }),
  ),
  gates: z.array(
    z.strictObject({ phase: text, title: text, items: z.array(z.strictObject({ id, label: text })) }),
  ),
  biggestIssues: z.array(text),
});
export const devDesignSchema = z.looseObject({
  meta: devMeta,
  references: z.array(z.looseObject({ name: text, url })),
});

export type Taxonomy = z.infer<typeof taxonomySchema>;
export type Diagnosis = z.infer<typeof diagnosisSchema>;
export type Answers = z.infer<typeof answersSchema>;
export type Routes = z.infer<typeof routesSchema>;
export type RouteId = z.infer<typeof routeId>;
export type Quest = z.infer<typeof questSchema>;
export type Quests = z.infer<typeof questsSchema>;
export type CatalogItem = z.infer<typeof catalogItemSchema>;
export type Catalog = z.infer<typeof catalogSchema>;
export type World = z.infer<typeof worldSchema>;
export type Gamification = z.infer<typeof gamificationSchema>;
export type ModelCases = z.infer<typeof modelCasesSchema>;
export type Ledger = z.infer<typeof ledgerSchema>;
export type Evolution = z.infer<typeof evolutionSchema>;
export type DevBusiness = z.infer<typeof devBusinessSchema>;
export type DevRisks = z.infer<typeof devRisksSchema>;
