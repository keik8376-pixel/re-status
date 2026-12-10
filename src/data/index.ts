/**
 * Validated, typed access to the user-facing data files in data/.
 * Parsing happens once at import time: invalid data fails fast (and in tests).
 * Developer-only data (business, risks, design) lives in ./dev.ts so it stays out of
 * the user-facing import path (docs/17 §5).
 */
import catalogJson from '../../data/catalog.json';
import diagnosisJson from '../../data/diagnosis.json';
import gamificationJson from '../../data/gamification.json';
import ledgerJson from '../../data/ledger.json';
import questsJson from '../../data/quests.json';
import routesJson from '../../data/routes.json';
import modelCasesJson from '../../data/seed_model_cases.json';
import taxonomyJson from '../../data/taxonomy.json';
import worldJson from '../../data/world.json';
import {
  catalogSchema,
  diagnosisSchema,
  gamificationSchema,
  ledgerSchema,
  modelCasesSchema,
  questsSchema,
  routesSchema,
  taxonomySchema,
  worldSchema,
} from './schemas.ts';

export const taxonomy = taxonomySchema.parse(taxonomyJson);
export const diagnosis = diagnosisSchema.parse(diagnosisJson);
export const routes = routesSchema.parse(routesJson);
export const quests = questsSchema.parse(questsJson);
export const catalog = catalogSchema.parse(catalogJson);
export const world = worldSchema.parse(worldJson);
export const gamification = gamificationSchema.parse(gamificationJson);
export const modelCases = modelCasesSchema.parse(modelCasesJson);
export const ledger = ledgerSchema.parse(ledgerJson);

export type * from './schemas.ts';
