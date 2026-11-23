/**
 * Warm-up sets before a working weight, as percentages of it, rounded to weights that can be
 * loaded. Weights are integer hundredths of the display unit, as in plates.ts.
 */

export type WarmupStep = {
  /** Percent of the working weight; 0 means the empty bar. */
  percent: number;
  reps: number;
};

export type WarmupPreset = 'light' | 'standard' | 'thorough';

export const WARMUP_PRESETS: Record<WarmupPreset, { label: string; steps: WarmupStep[] }> = {
  light: {
    label: 'Light',
    steps: [
      { percent: 50, reps: 5 },
      { percent: 75, reps: 3 },
    ],
  },
  standard: {
    label: 'Standard',
    steps: [
      { percent: 40, reps: 8 },
      { percent: 60, reps: 5 },
      { percent: 80, reps: 3 },
    ],
  },
  thorough: {
    label: 'Thorough',
    steps: [
      { percent: 0, reps: 10 },
      { percent: 40, reps: 5 },
      { percent: 60, reps: 3 },
      { percent: 75, reps: 2 },
      { percent: 85, reps: 1 },
    ],
  },
};

export type WarmupSet = { weight: number; reps: number; percent: number };

/**
 * Warm-up sets for `working`, starting from `base` (the empty bar, or 0 for dumbbells and
 * machines) in steps of `increment` (two of the smallest plate on a barbell). A set that would
 * equal or exceed the working weight, or repeat the weight before it, is left out; a warm-up
 * never goes below the base.
 */
export function warmupSets(
  working: number,
  base: number,
  increment: number,
  steps: WarmupStep[],
): WarmupSet[] {
  if (working <= base || increment <= 0) return [];
  const sets: WarmupSet[] = [];
  for (const step of steps) {
    const raw = (working * step.percent) / 100;
    const weight = Math.max(base, base + Math.round((raw - base) / increment) * increment);
    if (weight >= working) continue;
    const last = sets.at(-1);
    if (last && last.weight >= weight) continue;
    sets.push({ weight, reps: step.reps, percent: step.percent });
  }
  return sets;
}
