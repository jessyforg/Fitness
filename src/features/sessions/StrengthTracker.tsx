import { router } from 'expo-router';
import { Check, Plus, Timer, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useDb, useQuery } from '@/db';
import {
  Button,
  Card,
  colors,
  ConfirmDialog,
  NumberField,
  radii,
  spacing,
  Text,
  TextField,
  touchTarget,
} from '@/design';
import { LOAD_LABELS } from '@/domain/loadMode';
import { fromGrams, toGrams, type WeightUnit } from '@/domain/units';
import { formatDuration, restRemaining } from '@/domain/workout';
import { getPreferences } from '@/features/profile/preferencesRepository';

import { formatSet } from './format';
import {
  addSet,
  previousPerformance,
  removeSessionExercise,
  removeSet,
  setCompleted,
  setRestTarget,
  updateSessionFields,
  updateSet,
} from './sessionDetailRepository';
import type { SessionDetail, SessionExercise, SessionSet } from './types';
import { useNow } from './useNow';

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

/** Shows write errors without losing what the user sees; every edit is saved immediately. */
function useSave() {
  const [error, setError] = useState<string>();
  const save = (action: () => Promise<unknown>) => {
    setError(undefined);
    action().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  };
  return { error, save };
}

export function StrengthTracker({ session }: { session: SessionDetail }) {
  const prefs = useQuery((db) => getPreferences(db), [], ['user_profile']);
  const unit = prefs.data?.weightUnit ?? 'kg';
  const { error, save } = useSave();

  return (
    <>
      <RestBanner session={session} />
      {error ? (
        <Text color="danger" accessibilityRole="alert">
          {`Not saved: ${error}`}
        </Text>
      ) : null}
      {session.exercises.map((exercise) => (
        <ExerciseCard
          key={exercise.id}
          sessionId={session.id}
          exercise={exercise}
          unit={unit}
          save={save}
        />
      ))}
      <Button
        label="Add exercise"
        icon={Plus}
        variant="secondary"
        onPress={() =>
          router.push({ pathname: '/session/add-exercise', params: { sessionId: session.id } })
        }
      />
      <NotesField session={session} save={save} />
    </>
  );
}

type Save = (action: () => Promise<unknown>) => void;

function ExerciseCard({
  sessionId,
  exercise,
  unit,
  save,
}: {
  sessionId: string;
  exercise: SessionExercise;
  unit: WeightUnit;
  save: Save;
}) {
  const db = useDb();
  const previous = useQuery(
    (d) => previousPerformance(d, exercise.exerciseId, sessionId),
    [exercise.exerciseId, sessionId],
    ['sessions'],
  );
  const [confirm, setConfirm] = useState<
    { kind: 'set'; set: SessionSet } | { kind: 'exercise' } | null
  >(null);

  const lastTime = previous.data?.length
    ? `Last time: ${previous.data.map((s) => formatSet(s, unit)).join(', ')}`
    : null;

  return (
    <Card style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.flex}>
          <Text variant="heading" accessibilityRole="header">
            {exercise.name}
          </Text>
          {lastTime ? (
            <Text variant="label" color="textSecondary">
              {lastTime}
            </Text>
          ) : null}
        </View>
        <IconButton
          icon={Trash2}
          label={`Remove ${exercise.name}`}
          onPress={() => setConfirm({ kind: 'exercise' })}
        />
      </View>

      {exercise.sets.map((set, index) => (
        <SetRow
          key={set.id}
          number={index + 1}
          set={set}
          exercise={exercise}
          unit={unit}
          save={save}
          onRemove={() => setConfirm({ kind: 'set', set })}
        />
      ))}

      <Button
        label="Add set"
        accessibilityLabel={`Add set to ${exercise.name}`}
        icon={Plus}
        variant="ghost"
        onPress={() => save(() => addSet(db, exercise.id))}
      />

      <ConfirmDialog
        visible={confirm?.kind === 'set'}
        title={`Remove set ${confirm?.kind === 'set' ? confirm.set.position + 1 : ''}?`}
        message="Its values will be deleted from this session."
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          if (confirm?.kind === 'set') save(() => removeSet(db, confirm.set.id));
          setConfirm(null);
        }}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        visible={confirm?.kind === 'exercise'}
        title={`Remove ${exercise.name}?`}
        message="All of its sets in this session will be deleted."
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          save(() => removeSessionExercise(db, exercise.id));
          setConfirm(null);
        }}
        onCancel={() => setConfirm(null)}
      />
    </Card>
  );
}

function SetRow({
  number,
  set,
  exercise,
  unit,
  save,
  onRemove,
}: {
  number: number;
  set: SessionSet;
  exercise: SessionExercise;
  unit: WeightUnit;
  save: Save;
  onRemove: () => void;
}) {
  const db = useDb();
  const weightLabel = LOAD_LABELS[set.loadMode];
  const done = set.completedAt !== null;
  const showWeight = exercise.measure === 'reps_weight' && weightLabel !== null;
  const showReps = exercise.measure === 'reps_weight' || exercise.measure === 'reps';
  const timed = exercise.measure === 'hold' || exercise.measure === 'duration';
  const timeLabel = exercise.measure === 'hold' ? 'Hold' : 'Duration';
  const displayWeight =
    set.weightG === null ? null : Math.round(fromGrams(set.weightG, unit) * 10) / 10;

  return (
    <View style={[styles.setRow, done && styles.setDone]}>
      <View style={styles.setHeader}>
        <Text variant="label" color="textSecondary">{`Set ${number}`}</Text>
        <View style={styles.setActions}>
          <IconButton icon={X} label={`Remove set ${number}`} onPress={onRemove} />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={`Set ${number} done`}
            accessibilityState={{ checked: done }}
            onPress={() => save(() => setCompleted(db, set.id, done ? null : currentTime()))}
            style={[styles.check, done && styles.checkOn]}
          >
            <Check size={22} color={done ? colors.onAccent : colors.textSecondary} />
          </Pressable>
        </View>
      </View>
      <View style={styles.fields}>
        {showWeight ? (
          <View style={styles.field}>
            <NumberField
              label={weightLabel}
              unit={unit}
              accessibilityLabel={`Set ${number} ${weightLabel.toLowerCase()} in ${unit}`}
              value={displayWeight}
              decimals={1}
              step={unit === 'kg' ? 2.5 : 5}
              min={0}
              max={unit === 'kg' ? 1000 : 2200}
              onChange={(v) =>
                save(() => updateSet(db, set.id, { weightG: v === null ? null : toGrams(v, unit) }))
              }
            />
          </View>
        ) : null}
        {showReps ? (
          <View style={styles.field}>
            <NumberField
              label="Reps"
              accessibilityLabel={`Set ${number} reps`}
              value={set.reps}
              min={0}
              max={1000}
              onChange={(v) =>
                save(() => updateSet(db, set.id, { reps: v === null ? null : Math.round(v) }))
              }
            />
          </View>
        ) : null}
        {timed ? (
          <View style={styles.field}>
            <NumberField
              label={timeLabel}
              unit="s"
              accessibilityLabel={`Set ${number} ${timeLabel.toLowerCase()} in seconds`}
              value={set.holdS}
              step={5}
              min={0}
              max={86_400}
              onChange={(v) =>
                save(() => updateSet(db, set.id, { holdS: v === null ? null : Math.round(v) }))
              }
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Rest countdown after the most recently completed set, from its stored completion time. */
function RestBanner({ session }: { session: SessionDetail }) {
  const db = useDb();
  const now = useNow();
  const [skipped, setSkipped] = useState<number | null>(null);

  let latest: { completedAt: number; exercise: SessionExercise } | null = null;
  for (const exercise of session.exercises) {
    for (const set of exercise.sets) {
      if (set.completedAt !== null && (!latest || set.completedAt > latest.completedAt)) {
        latest = { completedAt: set.completedAt, exercise };
      }
    }
  }
  if (!latest || skipped === latest.completedAt) return null;
  const remaining = restRemaining(latest.completedAt, latest.exercise.targetRestS, now);
  if (remaining <= 0) return null;
  const { exercise, completedAt } = latest;

  return (
    <View style={styles.rest} accessibilityLiveRegion="polite">
      <Timer size={20} color={colors.onAccent} />
      <Text variant="heading" color="onAccent" style={styles.flex}>
        {`Rest ${formatDuration(remaining)}`}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add 30 seconds of rest"
        onPress={() => void setRestTarget(db, exercise.id, exercise.targetRestS + 30)}
        style={styles.restButton}
      >
        <Text variant="label" color="onAccent">
          +30 s
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Skip rest"
        onPress={() => setSkipped(completedAt)}
        style={styles.restButton}
      >
        <Text variant="label" color="onAccent">
          Skip
        </Text>
      </Pressable>
    </View>
  );
}

function NotesField({ session, save }: { session: SessionDetail; save: Save }) {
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

function IconButton({
  icon: Icon,
  label,
  onPress,
}: {
  icon: typeof X;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
    >
      <Icon size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  flex: { flex: 1 },
  setRow: {
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  setDone: { borderColor: colors.accent },
  setHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  setActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  field: { flexGrow: 1, flexBasis: 150 },
  check: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  iconButton: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  rest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.accent,
  },
  restButton: { minHeight: touchTarget, paddingHorizontal: spacing.sm, justifyContent: 'center' },
});
