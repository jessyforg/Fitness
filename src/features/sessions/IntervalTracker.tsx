import { router } from 'expo-router';
import { Check, Pause, Play, Plus, SkipForward } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Vibration, View } from 'react-native';

import { useDb } from '@/db';
import { Button, Card, colors, NumberField, radii, spacing, Text, touchTarget } from '@/design';
import { intervalClock, type IntervalPhase } from '@/domain/intervals';
import { formatDuration } from '@/domain/workout';

import {
  configureIntervals,
  pauseIntervalTimer,
  resumeIntervalTimer,
  skipIntervalPhase,
  startIntervalTimer,
  toggleRoundExercise,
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
        <IntervalClock session={session} save={save} />
      ) : (
        <IntervalSetup session={session} />
      )}
      <Circuit session={session} save={save} />
      <NotesField session={session} save={save} />
    </>
  );
}

function IntervalSetup({ session }: { session: SessionDetail }) {
  const db = useDb();
  const [rounds, setRounds] = useState<number | null>(session.intervals?.rounds ?? 8);
  const [workS, setWorkS] = useState<number | null>(session.intervals?.workS ?? 40);
  const [restS, setRestS] = useState<number | null>(session.intervals?.restS ?? 20);
  const [error, setError] = useState<string>();

  const start = async () => {
    setError(undefined);
    try {
      await configureIntervals(db, session.id, {
        rounds: rounds ?? 0,
        workS: workS ?? 0,
        restS: restS ?? 0,
      });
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
      <NumberField label="Rounds" value={rounds} min={1} max={100} onChange={setRounds} />
      <NumberField
        label="Work"
        unit="s"
        accessibilityLabel="Work in seconds"
        value={workS}
        step={5}
        min={5}
        max={3600}
        onChange={setWorkS}
      />
      <NumberField
        label="Rest"
        unit="s"
        accessibilityLabel="Rest in seconds"
        value={restS}
        step={5}
        min={0}
        max={3600}
        onChange={setRestS}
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

function IntervalClock({ session, save }: { session: SessionDetail; save: Save }) {
  const db = useDb();
  const now = useNow(250);
  const intervals = session.intervals!;
  const clock = intervalClock(intervals, intervals.timer, now);
  const phaseKey = `${clock.phase}-${clock.round}`;

  // Announce and buzz on each phase change; the countdown itself is not a live region.
  useEffect(() => {
    if (clock.phase === 'ready') return;
    const text =
      clock.phase === 'done'
        ? 'Intervals done'
        : `${PHASE_LABEL[clock.phase]}, round ${clock.round} of ${intervals.rounds}`;
    AccessibilityInfo.announceForAccessibility(text);
    Vibration.vibrate(clock.phase === 'done' ? [0, 300, 150, 300] : 250);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phaseKey]);

  const work = clock.phase === 'work';
  return (
    <Card style={[styles.card, styles.clock, work && styles.clockWork]}>
      <Text variant="heading" color={work ? 'accent' : 'textSecondary'}>
        {clock.paused ? 'Paused' : PHASE_LABEL[clock.phase]}
      </Text>
      <Text
        variant="timer"
        numberOfLines={1}
        adjustsFontSizeToFit
        accessibilityLabel={`${formatDuration(clock.remainingS)} left`}
      >
        {formatDuration(clock.remainingS)}
      </Text>
      <Text color="textSecondary">{`Round ${clock.round} of ${intervals.rounds}`}</Text>
      {clock.phase !== 'done' ? (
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
              onPress={() => save(() => skipIntervalPhase(db, session.id, currentTime()))}
            />
          </View>
        </View>
      ) : null}
    </Card>
  );
}

/** The exercises of the circuit, each ticked off per round. */
function Circuit({ session, save }: { session: SessionDetail; save: Save }) {
  const db = useDb();
  const now = useNow(1000);
  const intervals = session.intervals;
  const round = intervals ? intervalClock(intervals, intervals.timer, now).round : 1;
  const started = intervals?.timer.startedAt != null;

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
        return (
          <View key={exercise.id} style={styles.exerciseRow}>
            <Text style={styles.flex}>{exercise.name}</Text>
            {started ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={`${exercise.name} done in round ${round}`}
                accessibilityState={{ checked: done }}
                onPress={() =>
                  save(() => toggleRoundExercise(db, exercise.id, round, currentTime()))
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
          router.push({
            pathname: '/session/add-exercise',
            params: { sessionId: session.id },
          })
        }
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  clock: { alignItems: 'center' },
  clockWork: { borderColor: colors.accent },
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
