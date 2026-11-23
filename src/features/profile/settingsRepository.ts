import { notifyChange } from '@/db/changes';
import type { Db } from '@/db/driver';
import { useQuery } from '@/db/useQuery';
import {
  DEFAULT_SETTINGS,
  parseSettings,
  serializeSetting,
  type AppSettings,
  type SettingKey,
} from '@/domain/settings';

export async function getSettings(db: Db): Promise<AppSettings> {
  return parseSettings(
    await db.all<{ key: string; value: string }>('SELECT key, value FROM app_settings'),
  );
}

export async function setSetting<K extends SettingKey>(
  db: Db,
  key: K,
  value: AppSettings[K],
): Promise<void> {
  await db.run(
    'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, serializeSetting(key, value)],
  );
  notifyChange(['app_settings']);
}

/** Current settings; the defaults until the first load finishes. */
export function useSettings(): AppSettings {
  return useQuery((d) => getSettings(d), [], ['app_settings']).data ?? DEFAULT_SETTINGS;
}
