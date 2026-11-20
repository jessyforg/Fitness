import { notifyChange } from '@/db/changes';
import type { Db, SqlValue } from '@/db/driver';
import { isPlausibleHeight, type FitnessLevel } from '@/domain/profile';

export type Profile = {
  displayName: string | null;
  fitnessLevel: FitnessLevel | null;
  heightMm: number | null;
  preferredCategories: string[];
  objectives: string[];
  equipment: string[];
};

export type ProfilePatch = Partial<Profile>;

type PreferenceKind = 'preferred_category' | 'objective' | 'equipment';

const LISTS: [
  keyof Profile & ('preferredCategories' | 'objectives' | 'equipment'),
  PreferenceKind,
][] = [
  ['preferredCategories', 'preferred_category'],
  ['objectives', 'objective'],
  ['equipment', 'equipment'],
];

export class ProfileError extends Error {}

export async function getProfile(db: Db): Promise<Profile> {
  const row = await db.get<{
    display_name: string | null;
    fitness_level: FitnessLevel | null;
    height_mm: number | null;
  }>('SELECT display_name, fitness_level, height_mm FROM user_profile WHERE id = 1');
  const prefs = await db.all<{ kind: PreferenceKind; value: string }>(
    'SELECT kind, value FROM profile_preferences ORDER BY value',
  );
  const of = (kind: PreferenceKind) => prefs.filter((p) => p.kind === kind).map((p) => p.value);
  return {
    displayName: row?.display_name ?? null,
    fitnessLevel: row?.fitness_level ?? null,
    heightMm: row?.height_mm ?? null,
    preferredCategories: of('preferred_category'),
    objectives: of('objective'),
    equipment: of('equipment'),
  };
}

/** Saves the given fields; lists replace what was stored. One transaction. */
export async function updateProfile(db: Db, patch: ProfilePatch, now: number): Promise<void> {
  if (patch.heightMm != null && !isPlausibleHeight(patch.heightMm)) {
    throw new ProfileError('That height looks wrong');
  }
  const columns: [string, SqlValue][] = [];
  if (patch.displayName !== undefined) {
    columns.push(['display_name', patch.displayName?.trim().slice(0, 60) || null]);
  }
  if (patch.fitnessLevel !== undefined) columns.push(['fitness_level', patch.fitnessLevel]);
  if (patch.heightMm !== undefined) columns.push(['height_mm', patch.heightMm]);

  await db.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO user_profile (id, created_at, updated_at) VALUES (1, ?, ?)
       ON CONFLICT(id) DO NOTHING`,
      [now, now],
    );
    if (columns.length > 0) {
      await tx.run(
        `UPDATE user_profile SET ${columns.map(([c]) => `${c} = ?`).join(', ')}, updated_at = ?
         WHERE id = 1`,
        [...columns.map(([, v]) => v), now],
      );
    }
    for (const [key, kind] of LISTS) {
      const values = patch[key];
      if (values === undefined) continue;
      await tx.run('DELETE FROM profile_preferences WHERE kind = ?', [kind]);
      for (const value of new Set(values)) {
        await tx.run('INSERT INTO profile_preferences (kind, value) VALUES (?, ?)', [kind, value]);
      }
    }
  });
  notifyChange(['user_profile', 'profile_preferences']);
}
