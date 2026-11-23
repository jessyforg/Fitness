/**
 * Barbell loading. Every weight here is an integer number of hundredths of the display unit
 * (kg or lb): 20 kg is 2000, a 45 lb plate is 4500. Working in the user's own unit keeps
 * pound plates exact, which grams cannot (45 lb is 20,411.66 g).
 */
import { fromGrams, toGrams, type WeightUnit } from './units';

export type PlateLoad = {
  /** Plates for one side, heaviest first. */
  perSide: number[];
  /** What the bar weighs as loaded: bar + both sides. */
  total: number;
  /** Target minus total; above zero when the target cannot be made with these plates. */
  shortBy: number;
  /** The target is lighter than the empty bar. */
  belowBar: boolean;
};

/** Default plate sets: a standard competition set, and a common pound set. */
export const DEFAULT_PLATES: Record<WeightUnit, number[]> = {
  kg: [2500, 2000, 1500, 1000, 500, 250, 125],
  lb: [4500, 3500, 2500, 1000, 500, 250],
};

export const DEFAULT_BAR: Record<WeightUnit, number> = { kg: 2000, lb: 4500 };

/**
 * Plates for each side to reach `target` on a `bar`, using as many of each plate as needed,
 * heaviest first. With the usual plate sets (each plate at most half the next), heaviest-first
 * gives the fewest plates and the closest weight that does not go over.
 */
export function loadBar(target: number, bar: number, plates: number[]): PlateLoad {
  if (target <= bar) {
    return { perSide: [], total: bar, shortBy: Math.max(0, target - bar), belowBar: target < bar };
  }
  const sorted = [...new Set(plates.filter((p) => p > 0))].sort((a, b) => b - a);
  let side = Math.floor((target - bar) / 2);
  const perSide: number[] = [];
  for (const plate of sorted) {
    while (side >= plate) {
      perSide.push(plate);
      side -= plate;
    }
  }
  const total = bar + 2 * perSide.reduce((sum, p) => sum + p, 0);
  return { perSide, total, shortBy: target - total, belowBar: false };
}

/** Stored grams to hundredths of the display unit, and back. */
export function toHundredths(grams: number, unit: WeightUnit): number {
  return Math.round(fromGrams(grams, unit) * 100);
}

export function fromHundredths(hundredths: number, unit: WeightUnit): number {
  return toGrams(hundredths / 100, unit);
}

/** "2.5", "20", "1.25": a plate or bar weight without trailing zeros. */
export function formatHundredths(value: number): string {
  return String(value / 100);
}

/** Plate colour by competition convention, judged by its weight in kilograms. */
export type PlateColour = 'red' | 'blue' | 'yellow' | 'green' | 'white' | 'small';

export function plateColour(plate: number, unit: WeightUnit): PlateColour {
  const kg = unit === 'kg' ? plate / 100 : (plate / 100) * 0.45359237;
  if (kg >= 24.5) return 'red';
  if (kg >= 19.5) return 'blue';
  if (kg >= 14.5) return 'yellow';
  if (kg >= 9.5) return 'green';
  if (kg >= 4.5) return 'white';
  return 'small';
}
