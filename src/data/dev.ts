/** Developer-only data (docs/17 §5: 収益・リスク画面は開発者向け表示に限定). */
import businessJson from '../../data/dev/business.json';
import designJson from '../../data/dev/design.json';
import risksJson from '../../data/dev/risks.json';
import { devBusinessSchema, devDesignSchema, devRisksSchema } from './schemas.ts';

export const devBusiness = devBusinessSchema.parse(businessJson);
export const devRisks = devRisksSchema.parse(risksJson);
export const devDesign = devDesignSchema.parse(designJson);
