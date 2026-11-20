import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDb } from '@/db';
import { Card, Chip, NumberField, spacing, Text, TextField } from '@/design';

import { updateSessionFields } from './sessionDetailRepository';
import type { SessionDetail } from './types';

export type Save = (action: () => Promise<unknown>) => void;

/** Saves immediately and keeps the last error visible; the screen never waits for a write. */
export function useSave() {
  const [error, setError] = useState<string>();
  const save: Save = (action) => {
    setError(undefined);
    action().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  };
  return { error, save };
}

export function SaveError({ error }: { error: string | undefined }) {
  if (!error) return null;
  return (
    <Text color="danger" accessibilityRole="alert">
      {`Not saved: ${error}`}
    </Text>
  );
}

const NOTES_SAVE_DELAY_MS = 500;

/** Notes save after a short pause in typing, when leaving the field, and when leaving the screen. */
export function NotesField({ session, save }: { session: SessionDetail; save: Save }) {
  const db = useDb();
  const [notes, setNotes] = useState(session.notes ?? '');
  const pending = useRef<{ text: string; timer: ReturnType<typeof setTimeout> } | null>(null);

  const flush = () => {
    const current = pending.current;
    if (!current) return;
    clearTimeout(current.timer);
    pending.current = null;
    save(() => updateSessionFields(db, session.id, { notes: current.text }));
  };
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  });
  useEffect(() => () => flushRef.current(), []);

  return (
    <TextField
      label="Notes"
      value={notes}
      multiline
      maxLength={2000}
      onBlur={flush}
      onChangeText={(text) => {
        setNotes(text);
        if (pending.current) clearTimeout(pending.current.timer);
        pending.current = { text, timer: setTimeout(flush, NOTES_SAVE_DELAY_MS) };
      }}
    />
  );
}

/** Optional manual duration in minutes; empty means "use the timer". */
export function DurationField({ session, save }: { session: SessionDetail; save: Save }) {
  const db = useDb();
  const minutes =
    session.durationS === null ? null : Math.round((session.durationS / 60) * 100) / 100;
  return (
    <>
      <NumberField
        label="Duration"
        unit="min"
        accessibilityLabel="Duration in minutes"
        value={minutes}
        decimals={2}
        min={0}
        max={24 * 60}
        onChange={(v) =>
          save(() =>
            updateSessionFields(db, session.id, {
              durationOverrideS: v === null ? null : Math.round(v * 60),
            }),
          )
        }
      />
      <Text variant="caption" color="textMuted">
        {session.status === 'completed'
          ? 'Leave empty to use the start and finish times.'
          : 'Leave empty to use the timer, or enter how long it took if you are logging it afterwards.'}
      </Text>
    </>
  );
}

const LEVELS = Array.from({ length: 10 }, (_, i) => i + 1);

/** Effort from 1 (easy) to 10 (maximal); tapping the chosen level clears it. */
export function IntensityPicker({ session, save }: { session: SessionDetail; save: Save }) {
  const db = useDb();
  return (
    <Card style={styles.card}>
      <Text variant="label" color="textSecondary" accessibilityRole="header">
        How hard was it? (1 easy – 10 maximal)
      </Text>
      <View style={styles.levels}>
        {LEVELS.map((level) => (
          <Chip
            key={level}
            label={String(level)}
            accessibilityLabel={`Intensity ${level} of 10`}
            selected={session.intensity === level}
            onPress={() =>
              save(() =>
                updateSessionFields(db, session.id, {
                  intensity: session.intensity === level ? null : level,
                }),
              )
            }
          />
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  levels: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.xs },
});
