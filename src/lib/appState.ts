/**
 * The user's own records (docs/14: データは本人のもの). Phase 1 keeps them on this device only:
 * no account, no server, no external transmission. HP is a self-reported number only (no
 * health details), and evidence notes are free text the user writes.
 */
import { z } from 'zod';
import { answersSchema, questSchema, routeId } from '../data/schemas.ts';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const questRecordSchema = z.strictObject({
  status: z.enum(['todo', 'doing', 'done', 'dismissed']),
  checkedSteps: z.array(z.int().nonnegative()),
  evidence: z.string(),
  dueShift: z.int().nonnegative(),
  completedAt: isoDate.optional(),
});

/** One entry per change of chapter (価値観・ライフステージ・目指す道). Never a failure (principle 8). */
export const chapterEntrySchema = z.strictObject({
  date: isoDate,
  lifeStage: z.string(),
  values: z.array(z.string()),
  goal: z.string(),
  chosenRouteId: routeId.nullable(),
  /** Optional reason in the user's own words. */
  note: z.string().optional(),
});

export const appStateSchema = z.strictObject({
  diagnosis: z.strictObject({
    answers: answersSchema,
    /** Index of the question to resume from while the diagnosis is in progress. */
    currentStep: z.int().nonnegative(),
    /**
     * How each question was left, by question id: answered, or skipped (each skip lowers the
     * confidence until answered). Absent = not reached yet.
     */
    responses: z.record(z.string(), z.enum(['answered', 'skipped'])),
    completedAt: isoDate.nullable(),
    /**
     * The last completed appraisal, kept while a re-appraisal is in progress so the other screens
     * keep showing it until the new one is finished. Null otherwise.
     */
    previous: z
      .strictObject({
        answers: answersSchema,
        responses: z.record(z.string(), z.enum(['answered', 'skipped'])),
        completedAt: isoDate,
      })
      .nullable(),
  }),
  chosenRouteId: routeId.nullable(),
  chapterHistory: z.array(chapterEntrySchema),
  hp: z.number().min(0).max(100),
  questPlanStart: isoDate.nullable(),
  questRecords: z.record(z.string(), questRecordSchema),
  customQuests: z.array(questSchema),
  savedRecommendationIds: z.array(z.string()),
  checkins: z.array(isoDate),
  /** Developer-only screens (docs/17 §5). */
  dev: z.strictObject({
    riskGateIds: z.array(z.string()),
    businessSelectedIds: z.array(z.string()),
  }),
});

export type AppState = z.infer<typeof appStateSchema>;
export type QuestRecordState = z.infer<typeof questRecordSchema>;
export type ChapterEntry = z.infer<typeof chapterEntrySchema>;

export interface StateDefaults {
  answers: AppState['diagnosis']['answers'];
  hp: number;
  businessSelectedIds: string[];
}

export function initialState(defaults: StateDefaults): AppState {
  return {
    diagnosis: {
      answers: { ...defaults.answers },
      currentStep: 0,
      responses: {},
      completedAt: null,
      previous: null,
    },
    chosenRouteId: null,
    chapterHistory: [],
    hp: defaults.hp,
    questPlanStart: null,
    questRecords: {},
    customQuests: [],
    savedRecommendationIds: [],
    checkins: [],
    dev: { riskGateIds: [], businessSelectedIds: [...defaults.businessSelectedIds] },
  };
}
