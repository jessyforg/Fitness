import { WARMUP_PRESETS, warmupSets } from './warmup';

const standard = WARMUP_PRESETS.standard.steps;

test('standard warm-up for 100 kg on a 20 kg bar, in 2.5 kg steps', () => {
  expect(warmupSets(10000, 2000, 250, standard)).toEqual([
    { weight: 4000, reps: 8, percent: 40 },
    { weight: 6000, reps: 5, percent: 60 },
    { weight: 8000, reps: 3, percent: 80 },
  ]);
});

test('rounds each set to a loadable weight', () => {
  // 40/60/80 % of 137.5 kg = 55, 82.5, 110 kg.
  expect(warmupSets(13750, 2000, 250, standard).map((s) => s.weight)).toEqual([5500, 8250, 11000]);
  // 40 % of 97.5 kg is 39 kg; the nearest load in 2.5 kg steps from the bar is 40 kg.
  expect(warmupSets(9750, 2000, 250, standard)[0]?.weight).toBe(4000);
});

test('pounds: 225 lb on a 45 lb bar in 5 lb steps', () => {
  expect(warmupSets(22500, 4500, 500, standard).map((s) => s.weight)).toEqual([9000, 13500, 18000]);
});

test('the thorough preset starts with the empty bar', () => {
  const sets = warmupSets(10000, 2000, 250, WARMUP_PRESETS.thorough.steps);
  expect(sets[0]).toEqual({ weight: 2000, reps: 10, percent: 0 });
  expect(sets.map((s) => s.weight)).toEqual([2000, 4000, 6000, 7500, 8500]);
});

test('a light working weight drops sets that would sit on the bar twice or reach it', () => {
  // 30 kg: 40 % and 60 % both round to the 20 kg bar; 80 % is 25 kg.
  expect(warmupSets(3000, 2000, 250, standard).map((s) => s.weight)).toEqual([2000, 2500]);
});

test('nothing to warm up when the working weight is the bar or less', () => {
  expect(warmupSets(2000, 2000, 250, standard)).toEqual([]);
  expect(warmupSets(1000, 2000, 250, standard)).toEqual([]);
});

test('dumbbells start from zero', () => {
  expect(warmupSets(3000, 0, 200, standard).map((s) => s.weight)).toEqual([1200, 1800, 2400]);
});
