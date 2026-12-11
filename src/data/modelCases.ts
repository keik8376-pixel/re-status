/**
 * Fictional model cases with the prototype's expected outputs: test fixtures only (golden tests
 * of the appraisal). Kept out of ./index.ts so they are not shipped in the user-facing bundle.
 */
import modelCasesJson from '../../data/seed_model_cases.json';
import { modelCasesSchema } from './schemas.ts';

export const modelCases = modelCasesSchema.parse(modelCasesJson);
