import { migrate } from '../migrate';
import { migrations } from '../migrations';
import { openNodeDb, type NodeDb } from './nodeDriver';

/** A fully migrated (and seeded) database for tests. In memory unless a file path is given. */
export async function createTestDb(path?: string): Promise<NodeDb> {
  const db = openNodeDb(path);
  await migrate(db, migrations);
  return db;
}
