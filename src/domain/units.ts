/** Exact conversion factors. Storage is integer grams and metres; these apply only at the edges. */
export const GRAMS_PER_KG = 1000;
export const GRAMS_PER_LB = 453.59237;
export const METRES_PER_KM = 1000;
export const METRES_PER_MILE = 1609.344;

export type WeightUnit = 'kg' | 'lb';
export type DistanceUnit = 'km' | 'mi';

const gramsPer: Record<WeightUnit, number> = { kg: GRAMS_PER_KG, lb: GRAMS_PER_LB };
const metresPer: Record<DistanceUnit, number> = { km: METRES_PER_KM, mi: METRES_PER_MILE };

/** Converts a user-entered weight to whole grams for storage. */
export function toGrams(value: number, unit: WeightUnit): number {
  return Math.round(value * gramsPer[unit]);
}

/** Converts stored grams to the display unit, unrounded. */
export function fromGrams(grams: number, unit: WeightUnit): number {
  return grams / gramsPer[unit];
}

/** Converts a user-entered distance to whole metres for storage. */
export function toMetres(value: number, unit: DistanceUnit): number {
  return Math.round(value * metresPer[unit]);
}

/** Converts stored metres to the display unit, unrounded. */
export function fromMetres(metres: number, unit: DistanceUnit): number {
  return metres / metresPer[unit];
}

/** Formats a value with up to `decimals` places, dropping trailing zeros ("100", "102.5"). */
export function formatNumber(value: number, decimals: number): string {
  return String(Number(value.toFixed(decimals)));
}

export function formatWeight(grams: number, unit: WeightUnit, decimals = 1): string {
  return `${formatNumber(fromGrams(grams, unit), decimals)} ${unit}`;
}
