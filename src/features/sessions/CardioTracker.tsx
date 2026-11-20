import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChipGroup } from '@/components';
import { useDb, useQuery } from '@/db';
import { Card, NumberField, spacing, Text } from '@/design';
import { formatNumber, fromMetres, toMetres, type DistanceUnit } from '@/domain/units';
import {
  elapsedSeconds,
  formatDuration,
  formatPace,
  paceSecondsPerUnit,
  speedPerHour,
} from '@/domain/workout';
import { getPreferences } from '@/features/profile/preferencesRepository';

import { updateCardio } from './sessionDetailRepository';
import { DurationField, NotesField, SaveError, useSave } from './trackerParts';
import type { SessionDetail } from './types';
import { useNow } from './useNow';

const ENVIRONMENTS = [
  { value: 'indoor', label: 'Indoor' },
  { value: 'outdoor', label: 'Outdoor' },
];

export function formatSpeed(speed: number, unit: DistanceUnit): string {
  return `${speed.toFixed(1)} ${unit === 'km' ? 'km/h' : 'mph'}`;
}

export function CardioTracker({ session }: { session: SessionDetail }) {
  const db = useDb();
  const now = useNow();
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  const unit = prefs.data?.distanceUnit ?? 'km';
  const { error, save } = useSave();
  const cardio = session.cardio;
  const [hrError, setHrError] = useState<string>();

  const targetParts: string[] = [];
  if (cardio?.targetDurationS) {
    const s = cardio.targetDurationS;
    targetParts.push(s % 60 === 0 ? `${s / 60} min` : formatDuration(s));
  }
  if (cardio?.targetDistanceM) {
    targetParts.push(`${formatNumber(fromMetres(cardio.targetDistanceM, unit), 2)} ${unit}`);
  }
  const target = targetParts.length > 0 ? `Target: ${targetParts.join(' · ')}` : null;
  const distanceM = cardio?.distanceM ?? 0;
  const durationS = session.durationS ?? elapsedSeconds(session.startedAt, now);
  const pace = paceSecondsPerUnit(distanceM, durationS, unit);
  const speed = speedPerHour(distanceM, durationS, unit);
  const displayDistance =
    cardio?.distanceM == null ? null : Math.round(fromMetres(cardio.distanceM, unit) * 100) / 100;

  return (
    <>
      <SaveError error={error} />
      {target ? (
        <Text variant="heading" color="accent">
          {target}
        </Text>
      ) : null}
      <Card style={styles.card}>
        <NumberField
          label="Distance"
          unit={unit}
          value={displayDistance}
          decimals={2}
          step={0.1}
          min={0}
          max={1000}
          onChange={(v) =>
            save(() =>
              updateCardio(db, session.id, { distanceM: v === null ? null : toMetres(v, unit) }),
            )
          }
        />
        <DurationField session={session} save={save} />
        {pace !== null || speed !== null ? (
          <View style={styles.stats}>
            {pace !== null ? (
              <Text variant="heading">{`Pace ${formatPace(pace, unit)}`}</Text>
            ) : null}
            {speed !== null ? (
              <Text variant="heading">{`Speed ${formatSpeed(speed, unit)}`}</Text>
            ) : null}
          </View>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <ChipGroup
          label="Where"
          options={ENVIRONMENTS}
          selected={cardio?.environment ? [cardio.environment] : []}
          accessibilityPrefix="Where: "
          onToggle={(v) =>
            save(() =>
              updateCardio(db, session.id, {
                environment: cardio?.environment === v ? null : (v as 'indoor' | 'outdoor'),
              }),
            )
          }
        />
        <NumberField
          label="Average heart rate"
          unit="bpm"
          value={cardio?.avgHrBpm ?? null}
          step={5}
          onChange={(v) => {
            // Partial typing ("1", "14") is not a heart rate yet: save only plausible values,
            // and say so instead of silently clamping.
            if (v === null || (v >= 20 && v <= 250)) {
              setHrError(undefined);
              save(() =>
                updateCardio(db, session.id, { avgHrBpm: v === null ? null : Math.round(v) }),
              );
            } else {
              setHrError('Heart rate must be 20–250 bpm');
            }
          }}
        />
        {hrError ? (
          <Text variant="label" color="danger">
            {hrError}
          </Text>
        ) : null}
        {session.categoryKey === 'running_walking' ? (
          <NumberField
            label="Steps"
            value={cardio?.steps ?? null}
            step={100}
            min={0}
            max={1_000_000}
            onChange={(v) =>
              save(() => updateCardio(db, session.id, { steps: v === null ? null : Math.round(v) }))
            }
          />
        ) : null}
        {session.categoryKey === 'cycling_cardio' ? (
          <NumberField
            label="Resistance level"
            value={cardio?.resistanceLevel ?? null}
            min={0}
            max={100}
            onChange={(v) =>
              save(() =>
                updateCardio(db, session.id, {
                  resistanceLevel: v === null ? null : Math.round(v),
                }),
              )
            }
          />
        ) : null}
      </Card>

      <NotesField session={session} save={save} />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  stats: { gap: spacing.xs },
});
