import { fromGrams, toGrams, type DistanceUnit, type WeightUnit } from './units';

export const BODY_METRICS = [
  'weight',
  'body_fat',
  'waist',
  'chest',
  'hips',
  'arm',
  'thigh',
  'calf',
  'neck',
] as const;
export type BodyMetric = (typeof BODY_METRICS)[number];

export const BODY_METRIC_LABELS: Record<BodyMetric, string> = {
  weight: 'Body weight',
  body_fat: 'Body fat',
  waist: 'Waist',
  chest: 'Chest',
  hips: 'Hips',
  arm: 'Arm',
  thigh: 'Thigh',
  calf: 'Calf',
  neck: 'Neck',
};

/** Lengths show in cm with metric distances and in inches with miles. */
export type BodyUnits = { weight: WeightUnit; distance: DistanceUnit };

const MM_PER_IN = 25.4;

/** The unit a metric is entered and shown in. */
export function bodyUnit(metric: BodyMetric, units: BodyUnits): string {
  if (metric === 'weight') return units.weight;
  if (metric === 'body_fat') return '%';
  return units.distance === 'km' ? 'cm' : 'in';
}

/** Stored integer (grams, millimetres, or hundredths of a percent) from an entered number. */
export function toStored(metric: BodyMetric, value: number, units: BodyUnits): number {
  if (metric === 'weight') return toGrams(value, units.weight);
  if (metric === 'body_fat') return Math.round(value * 100);
  return Math.round(units.distance === 'km' ? value * 10 : value * MM_PER_IN);
}

/** The entered number back from the stored integer, unrounded. */
export function fromStored(metric: BodyMetric, stored: number, units: BodyUnits): number {
  if (metric === 'weight') return fromGrams(stored, units.weight);
  if (metric === 'body_fat') return stored / 100;
  return units.distance === 'km' ? stored / 10 : stored / MM_PER_IN;
}

/** Plausible stored ranges, inclusive; anything else is a typo. */
export const BODY_RANGES: Record<BodyMetric, [number, number]> = {
  weight: [20_000, 400_000],
  body_fat: [100, 7500],
  waist: [300, 2500],
  chest: [400, 2500],
  hips: [400, 2500],
  arm: [100, 1000],
  thigh: [200, 1500],
  calf: [150, 800],
  neck: [200, 800],
};

export function isPlausible(metric: BodyMetric, stored: number): boolean {
  const [min, max] = BODY_RANGES[metric];
  return Number.isInteger(stored) && stored >= min && stored <= max;
}
