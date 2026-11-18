import type { Migration } from '../driver';
import { initialSchema } from './001_initial';
import { seedCatalogue } from './002_seed_catalogue';
import { seedIllustratedExercises } from './003_seed_illustrated_exercises';
import { exerciseLoadMode } from './004_exercise_load_mode';
import { intervalsAndMetrics } from './005_intervals_and_metrics';
import { seedPrograms } from './006_programs';

/** All migrations, in order. Never edit one that has shipped; add a new one. */
export const migrations: Migration[] = [
  initialSchema,
  seedCatalogue,
  seedIllustratedExercises,
  exerciseLoadMode,
  intervalsAndMetrics,
  seedPrograms,
];
