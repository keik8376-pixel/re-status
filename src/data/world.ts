/** World updates. Separate from ./index.ts so they load only when the world screen is opened. */
import worldJson from '../../data/world.json';
import { worldSchema } from './schemas.ts';

export const world = worldSchema.parse(worldJson);
