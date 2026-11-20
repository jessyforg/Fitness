import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { Check, Pause, Play, Plus, SkipForward } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Vibration, View } from 'react-native';

import { useDb } from '@/db';
import { Button, Card, colors, NumberField, radii, spacing, Text, touchTarget } from '@/design';
import { intervalClock, type IntervalClock as Clock, type IntervalPhase } from '@/domain/intervals';
import { formatDuration } from '@/domain/workout';

import {
  configureIntervals,
  pauseIntervalTimer,
  resumeIntervalTimer,
  setRoundExercise,
  skipIntervalPhase,
  startIntervalTimer,
} from './intervalRepository';
import { NotesField, SaveError, type Save, useSave } from './trackerParts';
import type { SessionDetail } from './types';
import { useNow } from './useNow';

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

const PHASE_LABEL: Record<IntervalPhase, string> = {
  ready: 'Ready',
  work: 'Work',
  rest: 'Rest',
  done: 'Done',
};

/** HIIT and circuits: rounds of work and rest on a timer, with the circuit's exercises. */
export function IntervalTracker({ session }: { session: SessionDetail }) {
  const { error, save } = useSave();
  const started = session.intervals?.timer.startedAt != null;
  return (
    <>
      <SaveError error={error} />
      {started ? (
        <RunningIntervals session={session} save={save} />
      ) : (
        <>
          <IntervalSetup session={session} save={save} />
          <Circuit session={session} save={save} clock={null} />
        </>
      )}
      <NotesField session={session} save={save} />
    </>
  );
}

/** One clock for the countdown and the circuit, so both always agree on the round. */
function RunningIntervals({ session, save }: { session: SessionDetail; save: Save }) {
  const now = useNow(250);
  const intervals = session.intervals!;
  const clock = intervalClock(intervals, intervals.timer, now);
  return (
    <>
      <IntervalClock session={session} save={save} clock={clock} />
      <Circuit session={session} save={save} clock={clock} />
    </>
  );
}

function IntervalSetup({ session, save }: { session: SessionDetail; save: Save }) {
  const db = useDb();
  const [values, setValues] = useState({
    rounds: session.intervals?.rounds ?? 8,
    workS: session.intervals?.workS ?? 40,
    restS: session.intervals?.restS ?? 20,
  } as { rounds: number | null; workS: number | null; restS: number | null });
  const [error, setError] = useState<string>();

  // Saved as entered (CLAUDE.md: active-session data is written immediately), once valid.
  const change = (key: keyof typeof values, value: number | null) => {
    const next = { ...values, [key]: value };
    setValues(next);
    const { rounds, workS, restS } = next;
    if (rounds !== null && workS !== null && restS !== null) {
      save(() =>
        configureIntervals(db, session.id, { rounds, workS, restS }).catch(() => undefined),
      );
    }
  };

  const start = async () => {
    setError(undefined);
    const { rounds, workS, restS } = values;
    if (restS === null) {
      setError('Enter the rest time (0 for no rest)');
      return;
    }
    try {
      await configureIntervals(db, session.id, { rounds: rounds ?? 0, workS: workS ?? 0, restS });
      await startIntervalTimer(db, session.id, currentTime());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Card style={styles.card}>
      <Text variant="heading" accessibilityRole="header">
        Set up your intervals
      </Text>
      <NumberField
        label="Rounds"
        value={values.rounds}
        min={1}
        max={100}
        onChange={(v) => change('rounds', v)}
      />
      <NumberField
        label="Work"
        unit="s"
        accessibilityLabel="Work in seconds"
        value={values.workS}
        step={5}
        min={5}
        max={3600}
        onChange={(v) => change('workS', v)}
      />
      <NumberField
        label="Rest"
        unit="s"
        accessibilityLabel="Rest in seconds"
        value={values.restS}
        step={5}
        min={0}
        max={3600}
        onChange={(v) => change('restS', v)}
      />
      {error ? (
        <Text color="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button label="Start timer" icon={Play} onPress={() => void start()} />
    </Card>
  );
}

function IntervalClock({
  session,
  save,
  clock,
}: {
  session: SessionDetail;
  save: Save;
  clock: Clock;
}) {
  const db = useDb();
  const intervals = session.intervals!;
  const phaseKey = `${clock.phase}-${clock.round}`;
  const previous = useRef<string | null>(null);

  // Buzz and announce when the phase changes while watching; not when the screen opens.
  useEffect(() => {
    if (previous.current === null) {
      previous.current = phaseKey;
      return;
    }
    if (previous.current === phaseKey) return;
    previous.current = phaseKey;
    const text =
      clock.phase === 'done'
        ? 'Intervals done'
        : `${PHASE_LABEL[clock.phase]}, round ${clock.round} of ${intervals.rounds}`;
    AccessibilityInfo.announceForAccessibility(text);
    Vibration.vibrate(clock.phase === 'done' ? [0, 300, 150, 300] : 250);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phaseKey]);

  const done = clock.phase === 'done';
  const work = clock.phase === 'work';
  return (
    <Card style={[styles.card, styles.clock, work && styles.clockWork]}>
      <Text variant="heading" color={work ? 'accent' : 'textSecondary'}>
        {!done && clock.paused ? 'Paused' : PHASE_LABEL[clock.phase]}
      </Text>
      <Text
        variant="timer"
        numberOfLines={1}
        adjustsFontSizeToFit
        style={styles.timer}
        accessibilityLabel={`${formatDuration(clock.remainingS)} left`}
      >
        {formatDuration(clock.remainingS)}
      </Text>
      <Text color="textSecondary">{`Round ${clock.round} of ${intervals.rounds}`}</Text>
      {!done ? (
        <>
          <View style={styles.controls}>
            <View style={styles.flex}>
              {clock.paused ? (
                <Button
                  label="Resume"
                  icon={Play}
                  onPress={() => save(() => resumeIntervalTimer(db, session.id, currentTime()))}
                />
              ) : (
                <Button
                  label="Pause"
                  icon={Pause}
                  variant="secondary"
                  onPress={() => save(() => pauseIntervalTimer(db, session.id, currentTime()))}
                />
              )}
            </View>
            <View style={styles.flex}>
              <Button
                label="Skip"
                accessibilityLabel="Skip to next phase"
                icon={SkipForward}
                variant="ghost"
                onPress={() =>
                  save(() => skipIntervalPhase(db, session.id, currentTime(), phaseKey))
                }
              />
            </View>
          </View>
          {clock.paused ? null : <KeepScreenOn />}
        </>
      ) : null}
    </Card>
  );
}

/**
 * Keeps the screen on while mounted: Android pauses the app's timers when the screen sleeps,
 * which would stop the work/rest buzzes mid-workout.
 */
function KeepScreenOn() {
  useKeepAwake('interval-timer');
  return null;
}

/** The exercises of the circuit, each ticked off for the round the clock shows. */
function Circuit({
  session,
  save,
  clock,
}: {
  session: SessionDetail;
  save: Save;
  clock: Clock | null;
}) {
  const db = useDb();
  const round = clock?.round ?? 1;
  const nameCounts = new Map<string, number>();
  for (const e of session.exercises) nameCounts.set(e.name, (nameCounts.get(e.name) ?? 0) + 1);

  return (
    <Card style={styles.card}>
      <Text variant="heading" accessibilityRole="header">
        Circuit
      </Text>
      {session.exercises.length === 0 ? (
        <Text color="textSecondary">Optional: add the exercises you do each round.</Text>
      ) : null}
      {session.exercises.map((exercise) => {
        const done = exercise.sets.some((s) => s.roundNo === round && s.completedAt !== null);
        // Spoken names stay unique when the same exercise is in the circuit twice.
        const name =
          (nameCounts.get(exercise.name) ?? 0) > 1
            ? `${exercise.name} (${exercise.position + 1})`
            : exercise.name;
        return (
          <View key={exercise.id} style={styles.exerciseRow}>
            <Text style={styles.flex}>{exercise.name}</Text>
            {clock ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={`${name} done in round ${round}`}
                accessibilityState={{ checked: done }}
                onPress={() =>
                  save(() => setRoundExercise(db, exercise.id, round, !done, currentTime()))
                }
                style={[styles.check, done && styles.checkOn]}
              >
                <Check size={22} color={done ? colors.onAccent : colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        );
      })}
      <Button
        label="Add exercise"
        icon={Plus}
        variant="ghost"
        onPress={() =>
          router.push({ pathname: '/session/add-exercise', params: { sessionId: session.id } })
        }
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  clock: { alignItems: 'center' },
  clockWork: { borderColor: colors.accent },
  // Full width so adjustsFontSizeToFit shrinks the countdown instead of clipping it.
  timer: { alignSelf: 'stretch', textAlign: 'center' },
  controls: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch' },
  flex: { flex: 1 },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: touchTarget,
  },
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
});
