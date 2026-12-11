/** World updates and the data source ledger. Separate from ./index.ts so they load only when used. */
import ledgerJson from '../../data/ledger.json';
import worldJson from '../../data/world.json';
import { ledgerSchema, worldSchema } from './schemas.ts';

export const world = worldSchema.parse(worldJson);
export const ledger = ledgerSchema.parse(ledgerJson);
