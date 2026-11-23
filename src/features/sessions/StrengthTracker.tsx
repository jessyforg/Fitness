import { router } from 'expo-router';
import { Calculator, Link2, Plus, Timer, Trash2, Unlink2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, Vibration, View } from 'react-native';

import { useDb, useQuery } from '@/db';
import {
  Button,
  Card,
  CheckButton,
  ConfirmDialog,
  IconButton,
  iconSize,
  makeStyles,
  NumberField,
  plateTokens,
  touchTarget,
  radii,
  spacing,
  useColors,
  Text,
} from '@/design';
import { LOAD_LABELS } from '@/domain/loadMode';
import { formatWeight, fromGrams, toGrams, type WeightUnit } from '@/domain/units';
import { restsAfter, supersetPlaces, type SupersetPlace } from '@/domain/supersets';
import { formatDuration, restRemaining } from '@/domain/workout';
import { ExerciseThumbnail } from '@/features/catalog';
import { getPreferences } from '@/features/profile/preferencesRepository';
import { useSettings } from '@/features/profile/settingsRepository';

import { formatSet, liftedGrams } from './format';
import {
  addSet,
  previousPerformance,
  removeSessionExercise,
  removeSet,
  setCompleted,
  setRestTarget,
  setSupersetNext,
  updateSet,
} from './sessionDetailRepository';
import type { PreviousSet, SessionDetail, SessionExercise, SessionSet } from './types';
import { NotesField, SaveError, type Save, useSave } from './trackerParts';
import { syncRestAlert } from './restAlert';
import { useNow } from './useNow';
import { WeightToolsSheet } from './WeightToolsSheet';

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

export function StrengthTracker({ session }: { session: SessionDetail }) {
  const prefs = useQuery((db) => getPreferences(db), [], ['user_profile']);
  const unit = prefs.data?.weightUnit ?? 'kg';
  const { error, save } = useSave();
  const places = supersetPlaces(session.exercises.map((e) => e.supersetNext));

  return (
    <>
      <RestBanner session={session} save={save} />
      {session.exercises.length > 0 ? <LiftedTotal session={session} unit={unit} /> : null}
      <SaveError error={error} />
      {session.exercises.map((exercise, index) => (
        <ExerciseCard
          key={exercise.id}
          sessionId={session.id}
          exercise={exercise}
          unit={unit}
          save={save}
          place={places[index]}
          nextName={session.exercises[index + 1]?.name ?? null}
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

/** Live stats strip: total lifted (volume) and sets done; updates as sets are ticked. */
function LiftedTotal({ session, unit }: { session: SessionDetail; unit: WeightUnit }) {
  const styles = useStyles();
  const sets = session.exercises.flatMap((e) => e.sets);
  const total = liftedGrams(sets);
  const done = sets.filter((s) => s.completedAt !== null && s.setKind === 'normal').length;
  const lifted = formatWeight(total, unit, 0);
  const setsText = `${done} ${done === 1 ? 'set' : 'sets'} done`;
  return (
    <View
      style={styles.stats}
      accessible
      accessibilityLabel={`Total lifted ${lifted}, ${setsText}`}
    >
      <View style={styles.stat}>
        <Text variant="numeric">{lifted}</Text>
        <Text variant="caption" color="textSecondary">
          Volume
        </Text>
      </View>
      <View style={styles.stat}>
        <Text variant="numeric">{String(done)}</Text>
        <Text variant="caption" color="textSecondary">
          Sets done
        </Text>
      </View>
    </View>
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
  place,
  nextName = null,
}: {
  sessionId: string;
  exercise: SessionExercise;
  unit: WeightUnit;
  save: Save;
  /** Where it sits in a superset; omitted where supersets are not offered. */
  place?: SupersetPlace;
  /** The exercise after this one, which it can be joined to in a superset. */
  nextName?: string | null;
}) {
  const styles = useStyles();
  const colors = useColors();
  const tone = place?.index != null ? colors[plateTokens[place.index % plateTokens.length]!] : null;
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
  const [tools, setTools] = useState(false);

  const target = formatTarget(exercise);
  const lifted = liftedGrams(exercise.sets);
  const lifting = exercise.measure === 'reps_weight' && exercise.loadMode === 'external';
  // Warm-ups show "W"; working sets are numbered 1, 2, 3 on their own.
  let working = 0;
  const numbers = exercise.sets.map((s) => (s.setKind === 'warmup' ? 0 : ++working));

  return (
    <Card style={[styles.card, tone ? [styles.inSuperset, { borderLeftColor: tone }] : null]}>
      {place?.label && place.first ? (
        <Text variant="label" style={{ color: tone ?? undefined }}>
          {`Superset ${place.label}`}
        </Text>
      ) : null}
      <View style={styles.cardHeader}>
        <ExerciseThumbnail mediaUri={exercise.mediaUri} />
        <View style={styles.flex}>
          <Text variant="heading" accessibilityRole="header">
            {exercise.name}
          </Text>
          {target ? (
            <Text variant="label" color="accent">
              {target}
            </Text>
          ) : null}
          {lifted > 0 ? (
            <Text variant="label" color="textSecondary">
              {`Lifted ${formatWeight(lifted, unit, 0)}`}
            </Text>
          ) : null}
        </View>
        {lifting ? (
          <IconButton
            icon={Calculator}
            accessibilityLabel={`Plates and warm-up for ${exercise.name}`}
            onPress={() => setTools(true)}
          />
        ) : null}
        <IconButton
          icon={Trash2}
          accessibilityLabel={`Remove ${exercise.name} from this session`}
          onPress={() => setConfirm({ kind: 'exercise' })}
        />
      </View>

      <SetTableHeader exercise={exercise} unit={unit} />
      {exercise.sets.map((set, index) => (
        <SetRow
          key={set.id}
          number={numbers[index]!}
          warmupNumber={index + 1}
          set={set}
          previous={previous.data?.[index] ?? null}
          exercise={exercise}
          unit={unit}
          save={save}
          onRemove={() => setConfirm({ kind: 'set', set })}
        />
      ))}

      <View style={styles.cardActions}>
        <View style={styles.flex}>
          <Button
            label="Add set"
            accessibilityLabel={`Add set to ${exercise.name}`}
            icon={Plus}
            variant="ghost"
            onPress={() => save(() => addSet(db, exercise.id))}
          />
        </View>
        {place && nextName ? (
          <View style={styles.flex}>
            <Button
              label={exercise.supersetNext ? 'Unlink' : 'Superset'}
              accessibilityLabel={
                exercise.supersetNext
                  ? `Unlink ${exercise.name} from ${nextName}`
                  : `Superset ${exercise.name} with ${nextName}`
              }
              icon={exercise.supersetNext ? Unlink2 : Link2}
              variant="ghost"
              onPress={() => save(() => setSupersetNext(db, exercise.id, !exercise.supersetNext))}
            />
          </View>
        ) : null}
      </View>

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
      {tools ? (
        <WeightToolsSheet
          exercise={exercise}
          unit={unit}
          visible
          onClose={() => setTools(false)}
          save={save}
        />
      ) : null}
    </Card>
  );
}

/** Which value columns an exercise's set table has. */
function columnsFor(exercise: SessionExercise, unit: WeightUnit) {
  const weightLabel = exercise.measure === 'reps_weight' ? LOAD_LABELS[exercise.loadMode] : null;
  const prefix =
    exercise.loadMode === 'weighted' ? '+' : exercise.loadMode === 'assisted' ? '−' : '';
  return {
    weight: weightLabel ? `${prefix}${unit.toUpperCase()}` : null,
    reps: exercise.measure === 'reps_weight' || exercise.measure === 'reps',
    time: exercise.measure === 'hold' || exercise.measure === 'duration',
  };
}

/** Column headings: SET · PREVIOUS · KG · REPS · ✓ (hidden from screen readers; each field is named). */
function SetTableHeader({ exercise, unit }: { exercise: SessionExercise; unit: WeightUnit }) {
  const styles = useStyles();
  const columns = columnsFor(exercise, unit);
  return (
    <View
      style={styles.tableRow}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text variant="label" color="textMuted" style={styles.setCol}>
        SET
      </Text>
      <Text variant="label" color="textMuted" style={styles.previousCol}>
        PREVIOUS
      </Text>
      {columns.weight ? (
        <Text variant="label" color="textMuted" style={styles.valueColHead}>
          {columns.weight}
        </Text>
      ) : null}
      {columns.reps ? (
        <Text variant="label" color="textMuted" style={styles.valueColHead}>
          REPS
        </Text>
      ) : null}
      {columns.time ? (
        <Text variant="label" color="textMuted" style={styles.valueColHead}>
          SEC
        </Text>
      ) : null}
      <View style={styles.checkCol} />
    </View>
  );
}

/**
 * One set as a table row. Tap the set number to remove it, tap "previous" to copy last time's
 * values, tick to complete (the row turns green and the phone gives a short buzz).
 */
function SetRow({
  number,
  warmupNumber,
  set,
  previous,
  exercise,
  unit,
  save,
  onRemove,
}: {
  /** Working-set number; 0 for a warm-up. */
  number: number;
  /** Position among all sets, which names a warm-up for screen readers. */
  warmupNumber: number;
  set: SessionSet;
  previous: PreviousSet | null;
  exercise: SessionExercise;
  unit: WeightUnit;
  save: Save;
  onRemove: () => void;
}) {
  const styles = useStyles();
  const db = useDb();
  const columns = columnsFor(exercise, unit);
  const weightLabel = LOAD_LABELS[set.loadMode] ?? 'Weight';
  const done = set.completedAt !== null;
  const timeLabel = exercise.measure === 'hold' ? 'Hold' : 'Duration';
  // Two decimals so fractional plates (1.25 kg, 0.25 lb) show exactly as entered.
  const displayWeight =
    set.weightG === null ? null : Math.round(fromGrams(set.weightG, unit) * 100) / 100;
  const name =
    set.setKind === 'warmup'
      ? `${exercise.name} warm-up set ${warmupNumber}`
      : `${exercise.name} set ${number}`;
  const previousText = previous ? formatSet(previous, unit) : null;

  const toggleDone = () => {
    if (!done) Vibration.vibrate(15);
    save(() => setCompleted(db, set.id, done ? null : currentTime()));
  };
  const usePrevious = () => {
    if (!previous) return;
    save(() =>
      updateSet(db, set.id, {
        weightG: previous.weightG,
        reps: previous.reps,
        holdS: previous.holdS,
      }),
    );
  };

  return (
    <View style={[styles.tableRow, styles.setRow, done && styles.setDone]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${name}`}
        onPress={onRemove}
        style={styles.setCol}
      >
        <Text variant="heading" color={set.setKind === 'warmup' ? 'warning' : 'textPrimary'}>
          {set.setKind === 'warmup' ? 'W' : String(number)}
        </Text>
      </Pressable>
      {previousText ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Use last time for ${name}: ${previousText}`}
          onPress={usePrevious}
          style={styles.previousCol}
        >
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {previousText}
          </Text>
        </Pressable>
      ) : (
        <Text variant="caption" color="textMuted" style={styles.previousCol}>
          –
        </Text>
      )}
      {columns.weight ? (
        <View style={styles.valueCol}>
          <NumberField
            compact
            label={weightLabel}
            accessibilityLabel={`${name} ${weightLabel.toLowerCase()} in ${unit}`}
            value={displayWeight}
            decimals={2}
            min={0}
            max={unit === 'kg' ? 1000 : 2200}
            onChange={(v) =>
              save(() => updateSet(db, set.id, { weightG: v === null ? null : toGrams(v, unit) }))
            }
          />
        </View>
      ) : null}
      {columns.reps ? (
        <View style={styles.valueCol}>
          <NumberField
            compact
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
      {columns.time ? (
        <View style={styles.valueCol}>
          <NumberField
            compact
            label={timeLabel}
            accessibilityLabel={`${name} ${timeLabel.toLowerCase()} in seconds`}
            value={set.holdS}
            min={0}
            max={86_400}
            onChange={(v) =>
              save(() => updateSet(db, set.id, { holdS: v === null ? null : Math.round(v) }))
            }
          />
        </View>
      ) : null}
      <View style={styles.checkCol}>
        <CheckButton checked={done} accessibilityLabel={`${name} done`} onPress={toggleDone} />
      </View>
    </View>
  );
}

/** Rest countdown after the most recently completed set, from its stored completion time. */
function RestBanner({ session, save }: { session: SessionDetail; save: Save }) {
  const styles = useStyles();
  const colors = useColors();
  const db = useDb();
  const now = useNow();
  const [skipped, setSkipped] = useState<number | null>(null);

  let latest: { completedAt: number; exercise: SessionExercise; index: number } | null = null;
  for (const [index, exercise] of session.exercises.entries()) {
    for (const set of exercise.sets) {
      // On a tie, the exercise later in the workout counts as the latest.
      if (set.completedAt !== null && (!latest || set.completedAt >= latest.completedAt)) {
        latest = { completedAt: set.completedAt, exercise, index };
      }
    }
  }
  const completedAt = latest?.completedAt ?? null;
  // Within a superset you go straight to the next exercise; rest follows the last one.
  const rests = latest
    ? restsAfter(
        session.exercises.map((e) => e.supersetNext),
        latest.index,
      )
    : false;
  const targetS = rests ? (latest?.exercise.targetRestS ?? 0) : 0;
  const remaining = latest ? restRemaining(latest.completedAt, targetS, now) : 0;
  const running = latest !== null && skipped !== completedAt && remaining > 0;
  const endsAt =
    completedAt !== null && skipped !== completedAt && targetS > 0
      ? completedAt + targetS * 1000
      : null;
  const { restAlert } = useSettings();

  // The phone buzzes when the rest ends, even when locked. Not cancelled when this screen
  // closes: the rest goes on while you look at another tab. Finishing the session cancels it.
  useEffect(() => {
    void syncRestAlert(restAlert ? endsAt : null, currentTime()).catch(() => {});
  }, [endsAt, restAlert]);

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

const useStyles = makeStyles((c) => ({
  stats: {
    flexDirection: 'row',
    gap: spacing.xxl,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  stat: { gap: 0 },
  card: { gap: spacing.xs },
  /** A superset's exercises share a coloured edge. */
  inSuperset: { borderLeftWidth: 4 },
  cardActions: { flexDirection: 'row', gap: spacing.sm },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  flex: { flex: 1 },
  // Set table: SET · PREVIOUS · values · ✓
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  setRow: { borderRadius: radii.sm, paddingVertical: spacing.xs / 2 },
  setDone: { backgroundColor: c.doneSurface },
  setCol: {
    width: touchTarget - spacing.sm,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previousCol: { flex: 1.3, minHeight: touchTarget, justifyContent: 'center' },
  valueCol: { flex: 1 },
  valueColHead: { flex: 1, textAlign: 'center' },
  checkCol: { width: touchTarget, alignItems: 'center' },
  rest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: c.accent,
  },
  restButton: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: c.onAccent,
  },
}));
