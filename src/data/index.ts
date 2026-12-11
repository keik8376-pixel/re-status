/**
 * Validated, typed access to the user-facing data files in data/.
 * Parsing happens once at import time: invalid data fails fast (and in tests).
 * Catalog, world and ledger live in ./catalog.ts and ./world.ts (loaded with their screens).
 * Developer-only data (business, risks, design) lives in ./dev.ts so it stays out of
 * the user-facing import path (docs/17 §5).
 */
import diagnosisJson from '../../data/diagnosis.json';
import evolutionJson from '../../data/evolution.json';
import gamificationJson from '../../data/gamification.json';
import questsJson from '../../data/quests.json';
import routesJson from '../../data/routes.json';
import taxonomyJson from '../../data/taxonomy.json';
import {
  diagnosisSchema,
  evolutionSchema,
  gamificationSchema,
  questsSchema,
  routesSchema,
  taxonomySchema,
} from './schemas.ts';

export const taxonomy = taxonomySchema.parse(taxonomyJson);
export const diagnosis = diagnosisSchema.parse(diagnosisJson);
export const routes = routesSchema.parse(routesJson);
export const quests = questsSchema.parse(questsJson);
export const gamification = gamificationSchema.parse(gamificationJson);
export const evolution = evolutionSchema.parse(evolutionJson);

export type * from './schemas.ts';
