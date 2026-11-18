import type { Equipment, ExerciseMeasure, Muscle, TrackingMode } from '@/domain/catalog';

/**
 * Built-in catalogue. Ids are stable slugs ("builtin:<kind>:<slug>") so seeds are repeatable
 * and can never collide with user-created UUIDs. Never change an id once shipped.
 */

export type SeedCategory = {
  id: string;
  key: string;
  name: string;
  trackingMode: TrackingMode;
};

export type SeedActivityType = {
  id: string;
  categoryId: string;
  name: string;
  supportsDistance: boolean;
};

export type SeedExercise = {
  id: string;
  categoryId: string;
  name: string;
  equipment: Equipment;
  measure: ExerciseMeasure;
  primaryMuscles: Muscle[];
  secondaryMuscles: Muscle[];
  description: string;
  instructions: string[];
  /** workout-guide drawing slug, stored as media_uri 'workout-guide:<slug>'. */
  mediaSlug?: string;
};

const category = (key: string, name: string, trackingMode: TrackingMode): SeedCategory => ({
  id: `builtin:category:${key.replace(/_/g, '-')}`,
  key,
  name,
  trackingMode,
});

export const SEED_CATEGORIES: SeedCategory[] = [
  category('strength', 'Strength training', 'strength'),
  category('bodyweight', 'Bodyweight and calisthenics', 'strength'),
  category('running_walking', 'Running and walking', 'cardio'),
  category('cycling_cardio', 'Cycling and cardio', 'cardio'),
  category('hiit', 'HIIT and circuits', 'interval'),
  category('mobility', 'Yoga, mobility and flexibility', 'mobility'),
  category('sports_other', 'Sports and other', 'general'),
];

export const seedCategoryId = (key: string): string => {
  const found = SEED_CATEGORIES.find((c) => c.key === key);
  if (!found) throw new Error(`Unknown seed category ${key}`);
  return found.id;
};

const activity = (
  slug: string,
  categoryKey: string,
  name: string,
  supportsDistance = false,
): SeedActivityType => ({
  id: `builtin:activity:${slug}`,
  categoryId: seedCategoryId(categoryKey),
  name,
  supportsDistance,
});

export const SEED_ACTIVITY_TYPES: SeedActivityType[] = [
  activity('weight-training', 'strength', 'Weight training'),
  activity('calisthenics', 'bodyweight', 'Bodyweight training'),
  activity('running', 'running_walking', 'Running', true),
  activity('treadmill-run', 'running_walking', 'Treadmill run', true),
  activity('walking', 'running_walking', 'Walking', true),
  activity('cycling', 'cycling_cardio', 'Cycling', true),
  activity('indoor-cycling', 'cycling_cardio', 'Indoor cycling', true),
  activity('rowing', 'cycling_cardio', 'Rowing', true),
  activity('elliptical', 'cycling_cardio', 'Elliptical', true),
  activity('stair-climber', 'cycling_cardio', 'Stair climber'),
  activity('jump-rope', 'cycling_cardio', 'Jump rope'),
  activity('hiit', 'hiit', 'HIIT'),
  activity('circuit-training', 'hiit', 'Circuit training'),
  activity('yoga', 'mobility', 'Yoga'),
  activity('mobility', 'mobility', 'Mobility'),
  activity('stretching', 'mobility', 'Stretching'),
  activity('pilates', 'mobility', 'Pilates'),
  activity('swimming', 'sports_other', 'Swimming', true),
  activity('hiking', 'sports_other', 'Hiking', true),
  activity('football', 'sports_other', 'Football (soccer)'),
  activity('basketball', 'sports_other', 'Basketball'),
  activity('tennis', 'sports_other', 'Tennis'),
  activity('badminton', 'sports_other', 'Badminton'),
  activity('martial-arts', 'sports_other', 'Martial arts'),
  activity('climbing', 'sports_other', 'Climbing'),
  activity('dance', 'sports_other', 'Dance'),
  activity('other', 'sports_other', 'Other activity'),
];

type ExerciseSpec = Omit<SeedExercise, 'id' | 'categoryId'> & { slug: string };

const exercises = (categoryKey: string, specs: ExerciseSpec[]): SeedExercise[] =>
  specs.map(({ slug, ...rest }) => ({
    id: `builtin:exercise:${slug}`,
    categoryId: seedCategoryId(categoryKey),
    ...rest,
  }));

const STRENGTH = exercises('strength', [
  {
    slug: 'barbell-bench-press',
    name: 'Barbell bench press',
    equipment: 'barbell',
    measure: 'reps_weight',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'shoulders'],
    description: 'A horizontal press for chest strength, performed lying on a flat bench.',
    instructions: [
      'Lie on the bench with eyes under the bar and feet flat on the floor.',
      'Grip the bar slightly wider than shoulder width and unrack it over your shoulders.',
      'Lower the bar under control to the middle of your chest.',
      'Press the bar back up until your arms are straight.',
    ],
  },
  {
    slug: 'barbell-back-squat',
    name: 'Barbell back squat',
    equipment: 'barbell',
    measure: 'reps_weight',
    primaryMuscles: ['quadriceps', 'glutes'],
    secondaryMuscles: ['hamstrings', 'lower_back', 'core'],
    description: 'A loaded squat with the bar resting across the upper back.',
    instructions: [
      'Set the bar on your upper back and stand with feet about shoulder width apart.',
      'Brace your core and sit down and back, keeping your chest up.',
      'Descend until your thighs are at least parallel to the floor, if comfortable.',
      'Drive through your whole foot to stand back up.',
    ],
  },
  {
    slug: 'barbell-deadlift',
    name: 'Barbell deadlift',
    equipment: 'barbell',
    measure: 'reps_weight',
    primaryMuscles: ['hamstrings', 'glutes', 'lower_back'],
    secondaryMuscles: ['traps', 'forearms', 'quadriceps'],
    description: 'A hip hinge that lifts the bar from the floor to standing.',
    instructions: [
      'Stand with the bar over the middle of your feet.',
      'Hinge at the hips and grip the bar just outside your legs.',
      'Brace, keep your back neutral and push the floor away to stand up.',
      'Lower the bar by hinging back down with control.',
    ],
  },
  {
    slug: 'overhead-press',
    name: 'Overhead press',
    equipment: 'barbell',
    measure: 'reps_weight',
    primaryMuscles: ['shoulders'],
    secondaryMuscles: ['triceps', 'core'],
    description: 'A standing press of the bar from the shoulders to overhead.',
    instructions: [
      'Hold the bar at shoulder height with hands just outside shoulder width.',
      'Brace your core and squeeze your glutes.',
      'Press the bar straight up, moving your head back slightly to clear it.',
      'Lower the bar back to your shoulders under control.',
    ],
  },
  {
    slug: 'barbell-row',
    name: 'Barbell row',
    equipment: 'barbell',
    measure: 'reps_weight',
    primaryMuscles: ['upper_back', 'lats'],
    secondaryMuscles: ['biceps', 'lower_back'],
    description: 'A bent-over pull of the bar towards the torso.',
    instructions: [
      'Hinge forward with a flat back, holding the bar at arm’s length.',
      'Pull the bar to your lower ribs, squeezing your shoulder blades together.',
      'Lower the bar until your arms are straight.',
    ],
  },
  {
    slug: 'romanian-deadlift',
    name: 'Romanian deadlift',
    equipment: 'barbell',
    measure: 'reps_weight',
    primaryMuscles: ['hamstrings', 'glutes'],
    secondaryMuscles: ['lower_back'],
    description: 'A hinge from standing that emphasises the hamstrings.',
    instructions: [
      'Stand tall holding the bar in front of your thighs.',
      'With soft knees, push your hips back and slide the bar down your legs.',
      'Stop when you feel a strong hamstring stretch, keeping your back flat.',
      'Drive your hips forward to return to standing.',
    ],
  },
  {
    slug: 'dumbbell-bench-press',
    name: 'Dumbbell bench press',
    equipment: 'dumbbell',
    measure: 'reps_weight',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'shoulders'],
    description: 'A flat bench press using a dumbbell in each hand.',
    instructions: [
      'Lie on a bench holding dumbbells above your chest.',
      'Lower them to the sides of your chest with elbows at about 45 degrees.',
      'Press them back up until your arms are straight.',
    ],
  },
  {
    slug: 'dumbbell-shoulder-press',
    name: 'Dumbbell shoulder press',
    equipment: 'dumbbell',
    measure: 'reps_weight',
    primaryMuscles: ['shoulders'],
    secondaryMuscles: ['triceps'],
    description: 'A seated or standing overhead press with dumbbells.',
    instructions: [
      'Hold dumbbells at shoulder height with palms facing forward.',
      'Press them overhead until your arms are straight.',
      'Lower them back to shoulder height.',
    ],
  },
  {
    slug: 'one-arm-dumbbell-row',
    name: 'One-arm dumbbell row',
    equipment: 'dumbbell',
    measure: 'reps_weight',
    primaryMuscles: ['lats', 'upper_back'],
    secondaryMuscles: ['biceps'],
    description: 'A supported single-arm row for the back.',
    instructions: [
      'Place one hand and knee on a bench, holding a dumbbell in the other hand.',
      'Pull the dumbbell towards your hip, keeping your back flat.',
      'Lower it until your arm is straight. Repeat, then switch sides.',
    ],
  },
  {
    slug: 'goblet-squat',
    name: 'Goblet squat',
    equipment: 'dumbbell',
    measure: 'reps_weight',
    primaryMuscles: ['quadriceps', 'glutes'],
    secondaryMuscles: ['core'],
    description: 'A squat holding one weight at the chest, good for learning squat form.',
    instructions: [
      'Hold a dumbbell or kettlebell vertically against your chest.',
      'Squat down between your knees, keeping your chest up.',
      'Stand back up by pushing through your feet.',
    ],
  },
  {
    slug: 'dumbbell-lunge',
    name: 'Dumbbell lunge',
    equipment: 'dumbbell',
    measure: 'reps_weight',
    primaryMuscles: ['quadriceps', 'glutes'],
    secondaryMuscles: ['hamstrings', 'adductors'],
    description: 'A split-stance leg exercise holding dumbbells at your sides.',
    instructions: [
      'Stand tall holding dumbbells at your sides.',
      'Step forward and lower until both knees are bent at about 90 degrees.',
      'Push through the front foot to return. Alternate legs.',
    ],
  },
  {
    slug: 'dumbbell-biceps-curl',
    name: 'Dumbbell biceps curl',
    equipment: 'dumbbell',
    measure: 'reps_weight',
    primaryMuscles: ['biceps'],
    secondaryMuscles: ['forearms'],
    description: 'An elbow flexion exercise for the biceps.',
    instructions: [
      'Stand holding dumbbells with palms facing forward.',
      'Curl the weights up while keeping your elbows by your sides.',
      'Lower them slowly until your arms are straight.',
    ],
  },
  {
    slug: 'dumbbell-lateral-raise',
    name: 'Dumbbell lateral raise',
    equipment: 'dumbbell',
    measure: 'reps_weight',
    primaryMuscles: ['shoulders'],
    secondaryMuscles: ['traps'],
    description: 'A raise out to the sides for the side of the shoulders.',
    instructions: [
      'Stand holding light dumbbells at your sides.',
      'Raise your arms out to the sides until they are level with your shoulders.',
      'Lower them slowly.',
    ],
  },
  {
    slug: 'kettlebell-swing',
    name: 'Kettlebell swing',
    equipment: 'kettlebell',
    measure: 'reps_weight',
    primaryMuscles: ['glutes', 'hamstrings'],
    secondaryMuscles: ['core', 'shoulders'],
    description: 'An explosive hip hinge that swings the kettlebell to chest height.',
    instructions: [
      'Stand with feet wider than hips and the kettlebell in front of you.',
      'Hike the bell back between your legs with a flat back.',
      'Snap your hips forward to swing it to chest height.',
      'Let it swing back down and repeat.',
    ],
  },
  {
    slug: 'lat-pulldown',
    name: 'Lat pulldown',
    equipment: 'cable',
    measure: 'reps_weight',
    primaryMuscles: ['lats'],
    secondaryMuscles: ['biceps', 'upper_back'],
    description: 'A cable pull from overhead to the upper chest.',
    instructions: [
      'Sit at the machine and grip the bar wider than your shoulders.',
      'Pull the bar to your upper chest, leading with your elbows.',
      'Return the bar overhead under control.',
    ],
  },
  {
    slug: 'seated-cable-row',
    name: 'Seated cable row',
    equipment: 'cable',
    measure: 'reps_weight',
    primaryMuscles: ['upper_back', 'lats'],
    secondaryMuscles: ['biceps'],
    description: 'A seated horizontal pull on a cable machine.',
    instructions: [
      'Sit tall with feet on the platform and hold the handle.',
      'Pull the handle to your stomach, squeezing your shoulder blades.',
      'Extend your arms forward again without rounding your back.',
    ],
  },
  {
    slug: 'triceps-pushdown',
    name: 'Triceps pushdown',
    equipment: 'cable',
    measure: 'reps_weight',
    primaryMuscles: ['triceps'],
    secondaryMuscles: [],
    description: 'A cable extension of the elbows for the triceps.',
    instructions: [
      'Stand facing the cable with elbows tucked by your sides.',
      'Push the handle down until your arms are straight.',
      'Let it return slowly until your forearms are about horizontal.',
    ],
  },
  {
    slug: 'leg-press',
    name: 'Leg press',
    equipment: 'machine',
    measure: 'reps_weight',
    primaryMuscles: ['quadriceps', 'glutes'],
    secondaryMuscles: ['hamstrings'],
    description: 'A machine press of the legs against a weighted sled.',
    instructions: [
      'Sit in the machine with feet shoulder width apart on the platform.',
      'Release the safety and lower the platform until your knees are bent comfortably.',
      'Press the platform away without locking your knees.',
    ],
  },
  {
    slug: 'leg-curl',
    name: 'Leg curl',
    equipment: 'machine',
    measure: 'reps_weight',
    primaryMuscles: ['hamstrings'],
    secondaryMuscles: ['calves'],
    description: 'A machine knee flexion for the hamstrings.',
    instructions: [
      'Set up in the machine with the pad just above your heels.',
      'Curl your heels towards your glutes.',
      'Return slowly to the start.',
    ],
  },
  {
    slug: 'standing-calf-raise',
    name: 'Standing calf raise',
    equipment: 'machine',
    measure: 'reps_weight',
    primaryMuscles: ['calves'],
    secondaryMuscles: [],
    description: 'A raise onto the toes for the calf muscles.',
    instructions: [
      'Stand with the balls of your feet on the platform and heels hanging off.',
      'Rise onto your toes as high as you can.',
      'Lower your heels below the platform for a stretch.',
    ],
  },
]);

const BODYWEIGHT = exercises('bodyweight', [
  {
    slug: 'push-up',
    name: 'Push-up',
    equipment: 'bodyweight',
    measure: 'reps',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'shoulders', 'core'],
    description: 'A bodyweight press from a plank position.',
    instructions: [
      'Start in a plank with hands slightly wider than your shoulders.',
      'Lower your chest towards the floor, keeping your body in a straight line.',
      'Push back up until your arms are straight.',
    ],
  },
  {
    slug: 'pull-up',
    name: 'Pull-up',
    equipment: 'bodyweight',
    measure: 'reps',
    primaryMuscles: ['lats'],
    secondaryMuscles: ['biceps', 'upper_back'],
    description: 'A vertical pull of your body up to a bar, palms facing away.',
    instructions: [
      'Hang from the bar with hands slightly wider than your shoulders.',
      'Pull yourself up until your chin is over the bar.',
      'Lower yourself until your arms are straight.',
    ],
  },
  {
    slug: 'chin-up',
    name: 'Chin-up',
    equipment: 'bodyweight',
    measure: 'reps',
    primaryMuscles: ['lats', 'biceps'],
    secondaryMuscles: ['upper_back'],
    description: 'A vertical pull to a bar with palms facing you.',
    instructions: [
      'Hang from the bar with palms facing you, hands shoulder width apart.',
      'Pull yourself up until your chin is over the bar.',
      'Lower yourself with control.',
    ],
  },
  {
    slug: 'parallel-bar-dip',
    name: 'Parallel bar dip',
    equipment: 'bodyweight',
    measure: 'reps',
    primaryMuscles: ['triceps', 'chest'],
    secondaryMuscles: ['shoulders'],
    description: 'A press on parallel bars lowering and raising your body.',
    instructions: [
      'Support yourself on the bars with straight arms.',
      'Bend your elbows to lower your body until your shoulders are just below your elbows, if comfortable.',
      'Press back up to straight arms.',
    ],
  },
  {
    slug: 'bodyweight-squat',
    name: 'Bodyweight squat',
    equipment: 'none',
    measure: 'reps',
    primaryMuscles: ['quadriceps', 'glutes'],
    secondaryMuscles: ['hamstrings'],
    description: 'A squat with no added load.',
    instructions: [
      'Stand with feet shoulder width apart.',
      'Sit down and back as far as is comfortable, keeping your chest up.',
      'Stand back up.',
    ],
  },
  {
    slug: 'walking-lunge',
    name: 'Walking lunge',
    equipment: 'none',
    measure: 'reps',
    primaryMuscles: ['quadriceps', 'glutes'],
    secondaryMuscles: ['hamstrings', 'adductors'],
    description: 'Alternating forward lunges that travel across the floor.',
    instructions: [
      'Step forward and lower until both knees are bent.',
      'Bring the back foot through into the next step.',
      'Continue alternating legs.',
    ],
  },
  {
    slug: 'glute-bridge',
    name: 'Glute bridge',
    equipment: 'none',
    measure: 'reps',
    primaryMuscles: ['glutes'],
    secondaryMuscles: ['hamstrings', 'core'],
    description: 'A hip lift from lying on your back.',
    instructions: [
      'Lie on your back with knees bent and feet flat.',
      'Push through your heels to lift your hips until your body is straight from knees to shoulders.',
      'Lower your hips back down.',
    ],
  },
  {
    slug: 'plank',
    name: 'Plank',
    equipment: 'none',
    measure: 'hold',
    primaryMuscles: ['core'],
    secondaryMuscles: ['shoulders', 'glutes'],
    description: 'A static hold in a straight-body position on the forearms.',
    instructions: [
      'Rest on your forearms and toes with elbows under your shoulders.',
      'Keep your body in a straight line from head to heels.',
      'Hold the position while breathing steadily.',
    ],
  },
  {
    slug: 'side-plank',
    name: 'Side plank',
    equipment: 'none',
    measure: 'hold',
    primaryMuscles: ['obliques'],
    secondaryMuscles: ['core', 'shoulders'],
    description: 'A static hold on one forearm with the body sideways.',
    instructions: [
      'Lie on your side and prop yourself up on one forearm.',
      'Lift your hips so your body forms a straight line.',
      'Hold, then switch sides.',
    ],
  },
  {
    slug: 'hanging-knee-raise',
    name: 'Hanging knee raise',
    equipment: 'bodyweight',
    measure: 'reps',
    primaryMuscles: ['core', 'hip_flexors'],
    secondaryMuscles: ['forearms'],
    description: 'Raising the knees while hanging from a bar.',
    instructions: [
      'Hang from a bar with straight arms.',
      'Raise your knees towards your chest without swinging.',
      'Lower your legs with control.',
    ],
  },
  {
    slug: 'inverted-row',
    name: 'Inverted row',
    equipment: 'bodyweight',
    measure: 'reps',
    primaryMuscles: ['upper_back', 'lats'],
    secondaryMuscles: ['biceps', 'core'],
    description: 'A horizontal pull under a low bar or rings.',
    instructions: [
      'Lie under a bar set around waist height and grip it.',
      'Keep your body straight and pull your chest to the bar.',
      'Lower yourself until your arms are straight.',
    ],
  },
  {
    slug: 'pike-push-up',
    name: 'Pike push-up',
    equipment: 'none',
    measure: 'reps',
    primaryMuscles: ['shoulders'],
    secondaryMuscles: ['triceps'],
    description: 'A push-up with hips raised to work the shoulders.',
    instructions: [
      'Start in a push-up position, then walk your feet in and lift your hips high.',
      'Bend your elbows to lower the top of your head towards the floor.',
      'Press back up.',
    ],
  },
]);

const HIIT = exercises('hiit', [
  {
    slug: 'burpee',
    name: 'Burpee',
    equipment: 'none',
    measure: 'reps',
    primaryMuscles: ['full_body'],
    secondaryMuscles: [],
    description: 'A squat, plank and jump combined into one movement.',
    instructions: [
      'From standing, squat down and place your hands on the floor.',
      'Jump your feet back into a plank.',
      'Jump your feet back to your hands and jump up.',
    ],
  },
  {
    slug: 'mountain-climber',
    name: 'Mountain climber',
    equipment: 'none',
    measure: 'duration',
    primaryMuscles: ['core'],
    secondaryMuscles: ['shoulders', 'hip_flexors'],
    description: 'Fast alternating knee drives from a plank.',
    instructions: [
      'Start in a high plank.',
      'Drive one knee towards your chest, then switch legs quickly.',
      'Keep your hips level throughout.',
    ],
  },
  {
    slug: 'jumping-jack',
    name: 'Jumping jack',
    equipment: 'none',
    measure: 'duration',
    primaryMuscles: ['full_body'],
    secondaryMuscles: [],
    description: 'A rhythmic jump opening and closing arms and legs.',
    instructions: [
      'Stand with feet together and arms by your sides.',
      'Jump your feet apart while raising your arms overhead.',
      'Jump back to the start and repeat.',
    ],
  },
  {
    slug: 'high-knees',
    name: 'High knees',
    equipment: 'none',
    measure: 'duration',
    primaryMuscles: ['hip_flexors'],
    secondaryMuscles: ['calves', 'core'],
    description: 'Running on the spot with the knees lifted high.',
    instructions: [
      'Run on the spot, driving each knee up to hip height.',
      'Pump your arms and stay on the balls of your feet.',
    ],
  },
  {
    slug: 'jump-squat',
    name: 'Jump squat',
    equipment: 'none',
    measure: 'reps',
    primaryMuscles: ['quadriceps', 'glutes'],
    secondaryMuscles: ['calves'],
    description: 'A squat finished with an explosive jump.',
    instructions: [
      'Squat down with your chest up.',
      'Jump up as high as you can.',
      'Land softly and go straight into the next squat.',
    ],
  },
  {
    slug: 'kettlebell-thruster',
    name: 'Kettlebell thruster',
    equipment: 'kettlebell',
    measure: 'reps_weight',
    primaryMuscles: ['quadriceps', 'shoulders'],
    secondaryMuscles: ['glutes', 'triceps'],
    description: 'A front squat flowing into an overhead press.',
    instructions: [
      'Hold a kettlebell at your chest.',
      'Squat down, then drive up and press it overhead in one movement.',
      'Bring it back to your chest for the next rep.',
    ],
  },
]);

const MOBILITY = exercises('mobility', [
  {
    slug: 'downward-dog',
    name: 'Downward-facing dog',
    equipment: 'none',
    measure: 'hold',
    primaryMuscles: ['hamstrings', 'calves'],
    secondaryMuscles: ['shoulders'],
    description: 'An inverted V pose that stretches the back of the legs and shoulders.',
    instructions: [
      'Start on hands and knees.',
      'Lift your hips up and back to form an inverted V.',
      'Press your heels towards the floor and hold.',
    ],
  },
  {
    slug: 'childs-pose',
    name: 'Child’s pose',
    equipment: 'none',
    measure: 'hold',
    primaryMuscles: ['lower_back'],
    secondaryMuscles: ['lats', 'hip_flexors'],
    description: 'A resting pose sitting back on the heels with arms forward.',
    instructions: [
      'Kneel and sit back onto your heels.',
      'Fold forward and stretch your arms out in front.',
      'Rest your forehead down and breathe slowly.',
    ],
  },
  {
    slug: 'cat-cow',
    name: 'Cat-cow',
    equipment: 'none',
    measure: 'reps',
    primaryMuscles: ['lower_back'],
    secondaryMuscles: ['core'],
    description: 'Alternating spinal flexion and extension on hands and knees.',
    instructions: [
      'Start on hands and knees.',
      'Arch your back and lift your head (cow).',
      'Round your back and tuck your chin (cat). Move slowly between them.',
    ],
  },
  {
    slug: 'warrior-two',
    name: 'Warrior II',
    equipment: 'none',
    measure: 'hold',
    primaryMuscles: ['quadriceps'],
    secondaryMuscles: ['glutes', 'adductors', 'shoulders'],
    description: 'A wide standing lunge pose with arms extended.',
    instructions: [
      'Step your feet wide, turning your front foot forward.',
      'Bend your front knee over the ankle and extend your arms to the sides.',
      'Hold, then switch sides.',
    ],
  },
  {
    slug: 'pigeon-pose',
    name: 'Pigeon pose',
    equipment: 'none',
    measure: 'hold',
    primaryMuscles: ['glutes'],
    secondaryMuscles: ['hip_flexors'],
    description: 'A hip opener with one leg folded in front.',
    instructions: [
      'From hands and knees, bring one knee forward behind the same wrist.',
      'Extend the other leg straight back.',
      'Lower your hips towards the floor and hold, then switch sides.',
    ],
  },
  {
    slug: 'hip-flexor-stretch',
    name: 'Kneeling hip flexor stretch',
    equipment: 'none',
    measure: 'hold',
    primaryMuscles: ['hip_flexors'],
    secondaryMuscles: ['quadriceps'],
    description: 'A half-kneeling stretch for the front of the hip.',
    instructions: [
      'Kneel on one knee with the other foot in front.',
      'Tuck your pelvis and shift your hips forward gently.',
      'Hold, then switch sides.',
    ],
  },
  {
    slug: 'standing-hamstring-stretch',
    name: 'Standing hamstring stretch',
    equipment: 'none',
    measure: 'hold',
    primaryMuscles: ['hamstrings'],
    secondaryMuscles: ['calves'],
    description: 'A forward hinge over a straight leg to stretch the hamstrings.',
    instructions: [
      'Place one heel slightly in front of you with the leg straight.',
      'Hinge forward from the hips with a flat back.',
      'Hold, then switch sides.',
    ],
  },
  {
    slug: 'thoracic-rotation',
    name: 'Thoracic rotation',
    equipment: 'none',
    measure: 'reps',
    primaryMuscles: ['upper_back'],
    secondaryMuscles: ['obliques'],
    description: 'A rotation of the upper back from hands and knees or side-lying.',
    instructions: [
      'Start on hands and knees and place one hand behind your head.',
      'Rotate that elbow towards the ceiling, following it with your eyes.',
      'Return and repeat, then switch sides.',
    ],
  },
]);

export const SEED_EXERCISES: SeedExercise[] = [...STRENGTH, ...BODYWEIGHT, ...HIIT, ...MOBILITY];
