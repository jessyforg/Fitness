import { ChipGroup } from '@/components';
import { useDb } from '@/db';
import { Card } from '@/design';
import type { ThemePreference } from '@/domain/settings';

import { setSetting, useSettings } from './settingsRepository';

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** Light, dark, or follow the phone. Applies at once, on every screen. */
export function AppearanceCard() {
  const db = useDb();
  const { theme } = useSettings();
  return (
    <Card>
      <ChipGroup
        label="Appearance"
        options={THEMES}
        selected={[theme]}
        accessibilityPrefix="Appearance: "
        onToggle={(v) => void setSetting(db, 'theme', v as ThemePreference)}
      />
    </Card>
  );
}
