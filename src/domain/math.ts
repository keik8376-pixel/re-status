/** Small numeric helpers shared by the domain functions. */

/** Rounds .5 up (the prototype used Math.round). */
export const roundHalfUp = (value: number): number => Math.round(value);

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Arithmetic mean; 0 for an empty list. */
export const average = (values: readonly number[]): number =>
  values.length === 0 ? 0 : values.reduce((sum, v) => sum + v, 0) / values.length;
