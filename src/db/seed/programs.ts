/**
 * Built-in programs. Conservative, widely used templates: moderate volume, rest days between
 * hard sessions, and "start light" guidance. They are suggestions, not medical advice.
 * Ids are stable slugs; never change one that has shipped.
 */

export type SeedRoutineItem = {
  id: string;
  exerciseId: string | null;
  targetSets: number | null;
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  targetHoldS: number | null;
  targetDurationS: number | null;
  targetDistanceM: number | null;
  restS: number | null;
  notes: string | null;
};

export type SeedRoutine = {
  id: string;
  name: string;
  description: string;
  activityTypeId: string;
  items: SeedRoutineItem[];
};

export type SeedProgram = {
  id: string;
  name: string;
  description: string;
  targetAudience: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  objective: string;
  categoryId: string | null;
  daysPerWeek: number;
  durationWeeks: number;
  equipment: 'none' | 'minimal' | 'gym';
  routines: SeedRoutine[];
  days: { weekNo: number; dayNo: number; routineId: string; label: string | null }[];
};

const ex = (slug: string) => `builtin:exercise:${slug}`;
const activity = (slug: string) => `builtin:activity:${slug}`;
const category = (slug: string) => `builtin:category:${slug}`;

type ItemSpec =
  | [slug: string, sets: number, repsMin: number, repsMax: number, restS: number]
  | [slug: string, sets: number, 'hold', holdS: number, restS: number];

function routine(
  slug: string,
  name: string,
  description: string,
  activityTypeId: string,
  items: (ItemSpec | { durationS?: number; distanceM?: number; notes: string })[],
): SeedRoutine {
  const id = `builtin:routine:${slug}`;
  return {
    id,
    name,
    description,
    activityTypeId,
    items: items.map((spec, i) => {
      const base = {
        id: `${id}:${i + 1}`,
        exerciseId: null as string | null,
        targetSets: null as number | null,
        targetRepsMin: null as number | null,
        targetRepsMax: null as number | null,
        targetHoldS: null as number | null,
        targetDurationS: null as number | null,
        targetDistanceM: null as number | null,
        restS: null as number | null,
        notes: null as string | null,
      };
      if (!Array.isArray(spec)) {
        return {
          ...base,
          targetDurationS: spec.durationS ?? null,
          targetDistanceM: spec.distanceM ?? null,
          notes: spec.notes,
        };
      }
      if (spec[2] === 'hold') {
        const [slugName, sets, , holdS, restS] = spec;
        return { ...base, exerciseId: ex(slugName), targetSets: sets, targetHoldS: holdS, restS };
      }
      const [slugName, sets, repsMin, repsMax, restS] = spec;
      return {
        ...base,
        exerciseId: ex(slugName),
        targetSets: sets,
        targetRepsMin: repsMin,
        targetRepsMax: repsMax,
        restS,
      };
    }),
  };
}

const START_LIGHT =
  'Start with weights you could lift a few more times than the target, and add weight gradually when every set feels controlled.';

// ---- Beginner Full Body ------------------------------------------------------------------
const fbA = routine(
  'beginner-full-body-a',
  'Full Body A',
  START_LIGHT,
  activity('weight-training'),
  [
    ['goblet-squat', 3, 8, 12, 90],
    ['dumbbell-bench-press', 3, 8, 12, 90],
    ['one-arm-dumbbell-row', 3, 8, 12, 90],
    ['plank', 3, 'hold', 30, 60],
  ],
);
const fbB = routine(
  'beginner-full-body-b',
  'Full Body B',
  START_LIGHT,
  activity('weight-training'),
  [
    ['dumbbell-romanian-deadlift', 3, 8, 12, 90],
    ['dumbbell-shoulder-press', 3, 8, 12, 90],
    ['lat-pulldown', 3, 8, 12, 90],
    ['glute-bridge', 3, 12, 15, 60],
  ],
);

// ---- Upper/Lower ---------------------------------------------------------------------------
const upper = routine('upper-lower-upper', 'Upper', START_LIGHT, activity('weight-training'), [
  ['barbell-bench-press', 4, 6, 8, 150],
  ['barbell-row', 4, 6, 8, 150],
  ['overhead-press', 3, 8, 10, 120],
  ['lat-pulldown', 3, 8, 12, 90],
  ['dumbbell-biceps-curl', 2, 10, 12, 60],
  ['triceps-pushdown', 2, 10, 12, 60],
]);
const lower = routine('upper-lower-lower', 'Lower', START_LIGHT, activity('weight-training'), [
  ['barbell-back-squat', 4, 6, 8, 150],
  ['romanian-deadlift', 3, 8, 10, 120],
  ['leg-press', 3, 10, 12, 90],
  ['leg-curl', 3, 10, 12, 60],
  ['standing-calf-raise', 3, 12, 15, 60],
]);

// ---- Push/Pull/Legs ------------------------------------------------------------------------
const push = routine('ppl-push', 'Push', START_LIGHT, activity('weight-training'), [
  ['barbell-bench-press', 3, 6, 10, 150],
  ['incline-dumbbell-press', 3, 8, 12, 90],
  ['overhead-press', 3, 8, 10, 120],
  ['dumbbell-lateral-raise', 3, 12, 15, 60],
  ['rope-tricep-pushdown', 3, 10, 12, 60],
]);
const pull = routine('ppl-pull', 'Pull', START_LIGHT, activity('weight-training'), [
  ['barbell-row', 3, 6, 10, 150],
  ['lat-pulldown', 3, 8, 12, 90],
  ['seated-cable-row', 3, 10, 12, 90],
  ['face-pull', 3, 12, 15, 60],
  ['hammer-curl', 3, 10, 12, 60],
]);
const legs = routine('ppl-legs', 'Legs', START_LIGHT, activity('weight-training'), [
  ['barbell-back-squat', 3, 6, 10, 150],
  ['romanian-deadlift', 3, 8, 10, 120],
  ['bulgarian-split-squat', 3, 8, 10, 90],
  ['leg-curl', 3, 10, 12, 60],
  ['standing-calf-raise', 3, 12, 15, 60],
]);

// ---- Strength Development ------------------------------------------------------------------
const strengthNote =
  'Warm up with lighter sets first. Use a weight you can lift for every rep with good form, and add a small amount when all sets are done cleanly.';
const sdA = routine('strength-a', 'Strength A', strengthNote, activity('weight-training'), [
  ['barbell-back-squat', 3, 5, 5, 180],
  ['barbell-bench-press', 3, 5, 5, 180],
  ['barbell-row', 3, 5, 5, 150],
]);
const sdB = routine('strength-b', 'Strength B', strengthNote, activity('weight-training'), [
  ['barbell-back-squat', 3, 5, 5, 180],
  ['overhead-press', 3, 5, 5, 180],
  ['barbell-deadlift', 1, 5, 5, 180],
]);

// ---- Hypertrophy Training ------------------------------------------------------------------
const hUpper = routine(
  'hypertrophy-upper',
  'Hypertrophy Upper',
  START_LIGHT,
  activity('weight-training'),
  [
    ['incline-dumbbell-press', 3, 8, 12, 90],
    ['chest-supported-row', 3, 8, 12, 90],
    ['machine-shoulder-press', 3, 10, 12, 90],
    ['cable-fly', 3, 12, 15, 60],
    ['cable-curl', 3, 10, 15, 60],
    ['overhead-tricep-extension', 3, 10, 15, 60],
  ],
);
const hLower = routine(
  'hypertrophy-lower',
  'Hypertrophy Lower',
  START_LIGHT,
  activity('weight-training'),
  [
    ['hack-squat', 3, 8, 12, 120],
    ['dumbbell-romanian-deadlift', 3, 8, 12, 90],
    ['leg-extension', 3, 12, 15, 60],
    ['seated-leg-curl', 3, 12, 15, 60],
    ['hip-thrust', 3, 8, 12, 90],
    ['seated-calf-raise', 3, 12, 15, 60],
  ],
);

// ---- Beginner Running ----------------------------------------------------------------------
const runWalk = routine(
  'beginner-run-walk',
  'Run-walk',
  'Alternate about 1 minute of easy jogging with 2 minutes of walking. Run at a pace where you can still talk. Add jogging time only when it feels comfortable.',
  activity('running'),
  [{ durationS: 25 * 60, notes: 'Run-walk intervals at an easy pace' }],
);

// ---- 5K Preparation ------------------------------------------------------------------------
const easy20 = routine(
  '5k-easy-20',
  'Easy run (20 min)',
  'Easy conversational pace; walk breaks are fine.',
  activity('running'),
  [{ durationS: 20 * 60, notes: 'Easy pace' }],
);
const easy25 = routine(
  '5k-easy-25',
  'Easy run (25 min)',
  'Easy conversational pace; walk breaks are fine.',
  activity('running'),
  [{ durationS: 25 * 60, notes: 'Easy pace' }],
);
const LONG_KM = [2, 2.5, 3, 3.5, 4, 4, 4.5, 5];
const longRuns = LONG_KM.map((km, i) =>
  routine(
    `5k-long-week-${i + 1}`,
    `Long run, week ${i + 1} (${km} km)`,
    'Slow and steady; it is fine to walk parts of it. The aim is time on your feet, not speed.',
    activity('running'),
    [{ distanceM: km * 1000, notes: `${km} km at an easy pace` }],
  ),
);

// ---- Bodyweight Training -------------------------------------------------------------------
const bodyweight = routine(
  'bodyweight-full-body',
  'Bodyweight full body',
  'Choose an easier version (knee or incline push-ups, a higher bar for rows) whenever you cannot finish the minimum reps with good form.',
  activity('calisthenics'),
  [
    ['bodyweight-squat', 3, 10, 15, 60],
    ['push-up', 3, 6, 12, 90],
    ['inverted-row', 3, 6, 10, 90],
    ['walking-lunge', 3, 8, 12, 60],
    ['glute-bridge', 3, 12, 15, 60],
    ['plank', 3, 'hold', 30, 60],
  ],
);

// ---- Mobility and Flexibility --------------------------------------------------------------
const mobility = routine(
  'mobility-flow',
  'Mobility flow',
  'Move slowly and breathe steadily. Stretch to mild tension, never pain.',
  activity('mobility'),
  [
    ['cat-cow', 1, 8, 10, 15],
    ['worlds-greatest-stretch', 1, 5, 5, 15],
    ['downward-dog', 2, 'hold', 30, 15],
    ['hip-flexor-stretch', 2, 'hold', 30, 15],
    ['standing-hamstring-stretch', 2, 'hold', 30, 15],
    ['thoracic-rotation', 1, 8, 10, 15],
    ['childs-pose', 1, 'hold', 45, 0],
  ],
);

// ---- General Fitness -----------------------------------------------------------------------
const gfStrength = routine(
  'general-strength',
  'Strength circuit',
  START_LIGHT,
  activity('weight-training'),
  [
    ['goblet-squat', 3, 10, 12, 60],
    ['push-up', 3, 6, 12, 60],
    ['one-arm-dumbbell-row', 3, 10, 12, 60],
    ['plank', 3, 'hold', 30, 45],
  ],
);
const gfCardio = routine(
  'general-cardio',
  'Brisk walk',
  'A brisk walk where you are slightly out of breath but can still talk. Cycling or another steady cardio activity works too.',
  activity('walking'),
  [{ durationS: 30 * 60, notes: 'Brisk, steady pace' }],
);
const gfMobility = routine(
  'general-mobility',
  'Short mobility',
  'Move slowly and breathe steadily. Stretch to mild tension, never pain.',
  activity('mobility'),
  [
    ['cat-cow', 1, 8, 10, 15],
    ['hip-flexor-stretch', 2, 'hold', 30, 15],
    ['standing-hamstring-stretch', 2, 'hold', 30, 15],
    ['childs-pose', 1, 'hold', 45, 0],
  ],
);

const program = (
  p: Omit<SeedProgram, 'id' | 'days'> & { slug: string; days: SeedProgram['days'] },
): SeedProgram => {
  const { slug, ...rest } = p;
  return { id: `builtin:program:${slug}`, ...rest };
};
/** Week 1 of a weekly template; it repeats for the program's duration. */
const days = (list: [dayNo: number, r: SeedRoutine][]) =>
  list.map(([dayNo, r]) => ({ weekNo: 1, dayNo, routineId: r.id, label: null }));

export const SEED_PROGRAMS: SeedProgram[] = [
  program({
    slug: 'beginner-full-body',
    name: 'Beginner Full Body',
    description:
      'Three full-body sessions a week with simple dumbbell and machine exercises. Two workouts alternate so every muscle group is trained regularly with a rest day in between.',
    targetAudience: 'New to strength training, or returning after a long break.',
    level: 'beginner',
    objective: 'General strength',
    categoryId: category('strength'),
    daysPerWeek: 3,
    durationWeeks: 8,
    equipment: 'gym',
    routines: [fbA, fbB],
    days: days([
      [1, fbA],
      [3, fbB],
      [5, fbA],
    ]),
  }),
  program({
    slug: 'upper-lower',
    name: 'Upper/Lower',
    description:
      'Four sessions a week alternating upper-body and lower-body days, combining heavier compound lifts with accessory work.',
    targetAudience: 'Lifters with a few months of consistent training.',
    level: 'intermediate',
    objective: 'Strength and muscle',
    categoryId: category('strength'),
    daysPerWeek: 4,
    durationWeeks: 8,
    equipment: 'gym',
    routines: [upper, lower],
    days: days([
      [1, upper],
      [2, lower],
      [4, upper],
      [5, lower],
    ]),
  }),
  program({
    slug: 'push-pull-legs',
    name: 'Push/Pull/Legs',
    description:
      'Three sessions a week: pushing muscles (chest, shoulders, triceps), pulling muscles (back, biceps) and legs, each once a week.',
    targetAudience: 'Lifters comfortable with the main barbell and dumbbell lifts.',
    level: 'intermediate',
    objective: 'Muscle',
    categoryId: category('strength'),
    daysPerWeek: 3,
    durationWeeks: 8,
    equipment: 'gym',
    routines: [push, pull, legs],
    days: days([
      [1, push],
      [3, pull],
      [5, legs],
    ]),
  }),
  program({
    slug: 'strength-development',
    name: 'Strength Development',
    description:
      'A simple strength plan built on the squat, bench press, overhead press, row and deadlift for low reps, three times a week, adding weight in small steps.',
    targetAudience: 'Lifters who know the main barbell lifts and want to get stronger.',
    level: 'intermediate',
    objective: 'Strength',
    categoryId: category('strength'),
    daysPerWeek: 3,
    durationWeeks: 12,
    equipment: 'gym',
    routines: [sdA, sdB],
    days: days([
      [1, sdA],
      [3, sdB],
      [5, sdA],
    ]),
  }),
  program({
    slug: 'hypertrophy',
    name: 'Hypertrophy Training',
    description:
      'Four sessions a week in moderate rep ranges with machines, cables and dumbbells, aimed at building muscle size.',
    targetAudience: 'Lifters with some experience who want to build muscle.',
    level: 'intermediate',
    objective: 'Muscle',
    categoryId: category('strength'),
    daysPerWeek: 4,
    durationWeeks: 8,
    equipment: 'gym',
    routines: [hUpper, hLower],
    days: days([
      [1, hUpper],
      [2, hLower],
      [4, hUpper],
      [5, hLower],
    ]),
  }),
  program({
    slug: 'beginner-running',
    name: 'Beginner Running',
    description:
      'Three easy run-walk sessions a week to build the habit and stamina, with a rest day between runs.',
    targetAudience: 'People who are new to running or getting back into it.',
    level: 'beginner',
    objective: 'Endurance',
    categoryId: category('running-walking'),
    daysPerWeek: 3,
    durationWeeks: 8,
    equipment: 'none',
    routines: [runWalk],
    days: days([
      [1, runWalk],
      [3, runWalk],
      [5, runWalk],
    ]),
  }),
  program({
    slug: '5k-preparation',
    name: '5K Preparation',
    description:
      'Eight weeks of three runs a week: two easy runs and a longer run that grows from 2 km to 5 km.',
    targetAudience: 'People who can jog for about 10 minutes and want to complete a 5 km run.',
    level: 'beginner',
    objective: 'Run 5 km',
    categoryId: category('running-walking'),
    daysPerWeek: 3,
    durationWeeks: 8,
    equipment: 'none',
    routines: [easy20, easy25, ...longRuns],
    days: longRuns.flatMap((long, i) => [
      { weekNo: i + 1, dayNo: 1, routineId: easy20.id, label: null },
      { weekNo: i + 1, dayNo: 3, routineId: easy25.id, label: null },
      { weekNo: i + 1, dayNo: 6, routineId: long.id, label: null },
    ]),
  }),
  program({
    slug: 'bodyweight-training',
    name: 'Bodyweight Training',
    description:
      'Three full-body sessions a week with no equipment beyond a sturdy table or bar for rows.',
    targetAudience: 'Anyone training at home or without a gym.',
    level: 'beginner',
    objective: 'General strength',
    categoryId: category('bodyweight'),
    daysPerWeek: 3,
    durationWeeks: 8,
    equipment: 'none',
    routines: [bodyweight],
    days: days([
      [1, bodyweight],
      [3, bodyweight],
      [5, bodyweight],
    ]),
  }),
  program({
    slug: 'mobility-flexibility',
    name: 'Mobility and Flexibility',
    description:
      'Three short sessions a week of gentle stretches and mobility drills for the hips, hamstrings, back and shoulders.',
    targetAudience: 'Anyone who feels stiff, sits a lot, or wants a recovery routine.',
    level: 'beginner',
    objective: 'Mobility',
    categoryId: category('mobility'),
    daysPerWeek: 3,
    durationWeeks: 4,
    equipment: 'none',
    routines: [mobility],
    days: days([
      [1, mobility],
      [3, mobility],
      [5, mobility],
    ]),
  }),
  program({
    slug: 'general-fitness',
    name: 'General Fitness',
    description:
      'A balanced week: one strength circuit, one brisk walk or other cardio, and one mobility session.',
    targetAudience: 'Beginners who want an all-round routine with light equipment.',
    level: 'beginner',
    objective: 'General fitness',
    categoryId: null,
    daysPerWeek: 3,
    durationWeeks: 8,
    equipment: 'minimal',
    routines: [gfStrength, gfCardio, gfMobility],
    days: days([
      [1, gfStrength],
      [3, gfCardio],
      [5, gfMobility],
    ]),
  }),
];
