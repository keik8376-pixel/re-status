/** Recommendation catalog (図鑑). Separate from ./index.ts so it loads only with the screens that use it. */
import catalogJson from '../../data/catalog.json';
import { catalogSchema } from './schemas.ts';

export const catalog = catalogSchema.parse(catalogJson);
