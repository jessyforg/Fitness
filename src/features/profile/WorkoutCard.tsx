import { useState } from 'react';

import { ChipGroup } from '@/components';
import { useDb } from '@/db';
import { Card, spacing, Text } from '@/design';
import { enableRestAlerts } from '@/features/sessions';

import { setSetting, useSettings } from './settingsRepository';

const OPTIONS = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
];

/** Workout preferences: the alert when a rest ends while the phone is locked. */
export function WorkoutCard() {
  const db = useDb();
  const { restAlert } = useSettings();
  const [blocked, setBlocked] = useState(false);

  const choose = async (value: string) => {
    if (value === 'off') {
      setBlocked(false);
      await setSetting(db, 'restAlert', false);
      return;
    }
    const allowed = await enableRestAlerts();
    setBlocked(!allowed);
    if (allowed) await setSetting(db, 'restAlert', true);
  };

  return (
    <Card style={{ gap: spacing.sm }}>
      <ChipGroup
        label="Alert when rest ends"
        options={OPTIONS}
        selected={[restAlert ? 'on' : 'off']}
        accessibilityPrefix="Rest alert: "
        onToggle={(v) => void choose(v)}
      />
      <Text variant="caption" color="textMuted">
        The phone vibrates and shows a notification when a rest timer ends, even when it is locked.
      </Text>
      {blocked ? (
        <Text color="warning" accessibilityRole="alert">
          Notifications are turned off for FitTrack. Allow them in Android settings, then try again.
        </Text>
      ) : null}
    </Card>
  );
}
