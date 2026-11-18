import type { Migration } from '../driver';
import { initialSchema } from './001_initial';
import { seedCatalogue } from './002_seed_catalogue';
import { seedIllustratedExercises } from './003_seed_illustrated_exercises';

/** All migrations, in order. Never edit one that has shipped; add a new one. */
export const migrations: Migration[] = [initialSchema, seedCatalogue, seedIllustratedExercises];
