import { router } from 'expo-router';
import { Plus, Timer, Trash2, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';

import { useDb, useQuery } from '@/db';
import {
  Button,
  Card,
  CheckButton,
  colors,
  ConfirmDialog,
  IconButton,
  iconSize,
  NumberField,
  touchTarget,
  radii,
  spacing,
  Text,
} from '@/design';
import { LOAD_LABELS } from '@/domain/loadMode';
import { formatWeight, fromGrams, toGrams, type WeightUnit } from '@/domain/units';
import { formatDuration, restRemaining } from '@/domain/workout';
import { getPreferences } from '@/features/profile/preferencesRepository';

import { formatSet, liftedGrams } from './format';
import {
  addSet,
  previousPerformance,
  removeSessionExercise,
  removeSet,
  setCompleted,
  setRestTarget,
  updateSet,
} from './sessionDetailRepository';
import type { SessionDetail, SessionExercise, SessionSet } from './types';
import { NotesField, SaveError, type Save, useSave } from './trackerParts';
import { useNow } from './useNow';

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

export function StrengthTracker({ session }: { session: SessionDetail }) {
  const prefs = useQuery((db) => getPreferences(db), [], ['user_profile']);
  const unit = prefs.data?.weightUnit ?? 'kg';
  const { error, save } = useSave();

  return (
    <>
      <RestBanner session={session} save={save} />
      {session.exercises.length > 0 ? <LiftedTotal session={session} unit={unit} /> : null}
      <SaveError error={error} />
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

/** Total weight lifted so far and sets done; updates as sets are ticked. */
function LiftedTotal({ session, unit }: { session: SessionDetail; unit: WeightUnit }) {
  const sets = session.exercises.flatMap((e) => e.sets);
  const total = liftedGrams(sets);
  const done = sets.filter((s) => s.completedAt !== null && s.setKind === 'normal').length;
  const lifted = formatWeight(total, unit, 0);
  const setsText = `${done} ${done === 1 ? 'set' : 'sets'} done`;
  return (
    <Card
      style={styles.total}
      accessible
      accessibilityLabel={`Total lifted ${lifted}, ${setsText}`}
    >
      <View style={styles.flex}>
        <Text variant="label" color="textSecondary">
          Total lifted
        </Text>
        <Text variant="title">{lifted}</Text>
      </View>
      <Text color="textSecondary">{setsText}</Text>
    </Card>
  );
}

/** "Target: 3 × 8–12" or "Target: 3 × 30 s" for exercises started from a routine. */
function formatTarget(exercise: SessionExercise): string | null {
  if (exercise.targetSets === null) return null;
  const { targetSets: sets, targetRepsMin: min, targetRepsMax: max, targetHoldS: hold } = exercise;
  if (min !== null)
    return `Target: ${sets} × ${max !== null && max !== min ? `${min}–${max}` : min}`;
  if (hold !== null) return `Target: ${sets} × ${hold} s`;
  return `Target: ${sets} sets`;
}

/** One exercise of a session with its sets. Shared by the strength and mobility trackers. */
export function ExerciseCard({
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
    // The previous session never changes during this one; no need to reload on every edit.
    [],
  );
  const [confirm, setConfirm] = useState<
    { kind: 'set'; set: SessionSet } | { kind: 'exercise' } | null
  >(null);

  const target = formatTarget(exercise);
  const lifted = liftedGrams(exercise.sets);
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
          {target ? (
            <Text variant="label" color="accent">
              {target}
            </Text>
          ) : null}
          {lastTime ? (
            <Text variant="label" color="textSecondary">
              {lastTime}
            </Text>
          ) : null}
          {lifted > 0 ? (
            <Text variant="label" color="textSecondary">
              {`Lifted ${formatWeight(lifted, unit, 0)}`}
            </Text>
          ) : null}
        </View>
        <IconButton
          icon={Trash2}
          accessibilityLabel={`Remove ${exercise.name} from this session`}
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
  // Two decimals so fractional plates (1.25 kg, 0.25 lb) show exactly as entered.
  const displayWeight =
    set.weightG === null ? null : Math.round(fromGrams(set.weightG, unit) * 100) / 100;
  const name = `${exercise.name} set ${number}`;

  return (
    <View style={[styles.setRow, done && styles.setDone]}>
      <View style={styles.setHeader}>
        <Text variant="label" color="textSecondary">{`Set ${number}`}</Text>
        <View style={styles.setActions}>
          <IconButton icon={X} accessibilityLabel={`Remove ${name}`} onPress={onRemove} />
          <CheckButton
            checked={done}
            accessibilityLabel={`${name} done`}
            onPress={() => save(() => setCompleted(db, set.id, done ? null : currentTime()))}
          />
        </View>
      </View>
      <View style={styles.fields}>
        {showWeight ? (
          <View style={styles.field}>
            <NumberField
              label={weightLabel}
              unit={unit}
              accessibilityLabel={`${name} ${weightLabel.toLowerCase()} in ${unit}`}
              value={displayWeight}
              decimals={2}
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
              accessibilityLabel={`${name} reps`}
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
              accessibilityLabel={`${name} ${timeLabel.toLowerCase()} in seconds`}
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
function RestBanner({ session, save }: { session: SessionDetail; save: Save }) {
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
  const completedAt = latest?.completedAt ?? null;
  const targetS = latest?.exercise.targetRestS ?? 0;
  const remaining = latest ? restRemaining(latest.completedAt, targetS, now) : 0;
  const running = latest !== null && skipped !== completedAt && remaining > 0;

  // Announce the start once. The countdown itself is not a live region: screen readers
  // would otherwise read it out every second.
  useEffect(() => {
    if (completedAt !== null && currentTime() - completedAt < targetS * 1000) {
      AccessibilityInfo.announceForAccessibility(`Rest started, ${formatDuration(targetS)}`);
    }
    // Only a newly completed set starts a rest; a changed target is not a new rest.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completedAt]);

  if (!running || !latest) return null;
  const { exercise } = latest;

  return (
    <View style={styles.rest} testID="rest-banner">
      <Timer size={iconSize.md} color={colors.onAccent} />
      <Text variant="heading" color="onAccent" style={styles.flex}>
        {`Rest ${formatDuration(remaining)}`}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add 30 seconds of rest"
        onPress={() => save(() => setRestTarget(db, exercise.id, exercise.targetRestS + 30))}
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

const styles = StyleSheet.create({
  total: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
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
  rest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.accent,
  },
  restButton: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.onAccent,
  },
});
