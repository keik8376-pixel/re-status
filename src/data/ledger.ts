/** Data source ledger (not shown to users yet; see docs/04 2026-12-11). Separate so no screen ships it. */
import ledgerJson from '../../data/ledger.json';
import { ledgerSchema } from './schemas.ts';

export const ledger = ledgerSchema.parse(ledgerJson);
