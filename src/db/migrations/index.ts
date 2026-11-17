import type { Migration } from '../driver';
import { initialSchema } from './001_initial';

/** All migrations, in order. Never edit one that has shipped; add a new one. */
export const migrations: Migration[] = [initialSchema];
