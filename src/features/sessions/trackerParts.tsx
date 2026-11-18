import { useState } from 'react';

import { useDb } from '@/db';
import { NumberField, Text, TextField } from '@/design';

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

export function NotesField({ session, save }: { session: SessionDetail; save: Save }) {
  const db = useDb();
  const [notes, setNotes] = useState(session.notes ?? '');
  return (
    <TextField
      label="Notes"
      value={notes}
      multiline
      maxLength={2000}
      onChangeText={(text) => {
        setNotes(text);
        save(() => updateSessionFields(db, session.id, { notes: text }));
      }}
    />
  );
}

/** Optional manual duration in minutes; empty means "use the timer". */
export function DurationField({ session, save }: { session: SessionDetail; save: Save }) {
  const db = useDb();
  const minutes =
    session.durationS === null ? null : Math.round((session.durationS / 60) * 10) / 10;
  return (
    <>
      <NumberField
        label="Duration"
        unit="min"
        accessibilityLabel="Duration in minutes"
        value={minutes}
        decimals={1}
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
        Leave empty to use the timer, or enter how long it took if you are logging it afterwards.
      </Text>
    </>
  );
}
