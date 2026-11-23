import { router, useLocalSearchParams } from 'expo-router';
import { ArrowDown, ArrowUp, Link2, Plus, Trash2, Unlink2 } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChipGroup } from '@/components';
import { useDb, useQuery } from '@/db';
import {
  Button,
  Card,
  IconButton,
  NumberField,
  plateTokens,
  Screen,
  spacing,
  Text,
  TextField,
  useColors,
} from '@/design';
import { supersetPlaces, type SupersetPlace } from '@/domain/supersets';
import { fromGrams, fromMetres, toGrams, toMetres, type WeightUnit } from '@/domain/units';
import { listActivityTypes } from '@/features/catalog';
import { getPreferences } from '@/features/profile/preferencesRepository';

import {
  addRoutineItem,
  createRoutine,
  getRoutine,
  moveRoutineItem,
  removeRoutineItem,
  setRoutineItemSuperset,
  updateRoutine,
  updateRoutineItem,
} from './routineRepository';
import type { ItemTargets, Routine, RoutineItem } from './types';

const currentTime = () => Date.now();

/** /routine/new creates a routine; /routine/edit?id=… edits one. Every change saves at once. */
export default function RoutineEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return id ? <EditRoutine id={id} /> : <NewRoutine />;
}

function NewRoutine() {
  const db = useDb();
  const types = useQuery((d) => listActivityTypes(d), [], ['activity_types']);
  const [name, setName] = useState('');
  const [activityTypeId, setActivityTypeId] = useState<string>();
  const [errors, setErrors] = useState<{ name?: string; activity?: string }>({});
  const saving = useRef(false);

  const create = async () => {
    if (saving.current) return;
    if (!activityTypeId) {
      setErrors({ activity: 'Choose an activity' });
      return;
    }
    saving.current = true;
    try {
      const result = await createRoutine(db, { name, activityTypeId }, currentTime());
      if (!result.ok) setErrors(result.errors);
      else router.replace({ pathname: '/routine/edit', params: { id: result.id } });
    } finally {
      saving.current = false;
    }
  };

  return (
    <Screen bottomSafeArea>
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        maxLength={60}
        error={errors.name}
      />
      <ChipGroup
        label="Activity"
        options={(types.data ?? []).map((t) => ({ value: t.id, label: t.name }))}
        selected={activityTypeId ? [activityTypeId] : []}
        accessibilityPrefix="Activity: "
        onToggle={setActivityTypeId}
        error={errors.activity}
      />
      <Button label="Create routine" onPress={() => void create()} />
    </Screen>
  );
}

function EditRoutine({ id }: { id: string }) {
  const routine = useQuery((d) => getRoutine(d, id), [id], ['routines']);
  if (!routine.data) return null;
  return <RoutineForm routine={routine.data} />;
}

function RoutineForm({ routine }: { routine: Routine }) {
  const db = useDb();
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  const distanceUnit = prefs.data?.distanceUnit ?? 'km';
  const weightUnit = prefs.data?.weightUnit ?? 'kg';
  const [name, setName] = useState(routine.name);
  const [error, setError] = useState<string>();
  const cardio = routine.trackingMode === 'cardio';
  const places = supersetPlaces(routine.items.map((i) => i.supersetNext));

  const save = (action: () => Promise<unknown>) => {
    setError(undefined);
    action().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  };

  return (
    <Screen bottomSafeArea>
      <TextField
        label="Name"
        value={name}
        maxLength={60}
        onChangeText={(text) => {
          setName(text);
          if (text.trim()) save(() => updateRoutine(db, routine.id, { name: text }, currentTime()));
        }}
      />
      <Text color="textSecondary">{routine.activityName}</Text>
      {error ? (
        <Text color="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      {routine.items.map((item, index) => (
        <ItemCard
          key={item.id}
          item={item}
          place={places[index]!}
          nextName={
            routine.items[index + 1]?.exerciseId && item.exerciseId
              ? uniqueName(routine.items, routine.items[index + 1]!)
              : null
          }
          name={uniqueName(routine.items, item)}
          first={index === 0}
          last={index === routine.items.length - 1}
          distanceUnit={distanceUnit}
          weightUnit={weightUnit}
          save={save}
        />
      ))}

      {cardio ? (
        routine.items.length === 0 ? (
          <Button
            label="Add a target"
            icon={Plus}
            variant="secondary"
            onPress={() =>
              save(() =>
                addRoutineItem(db, routine.id, { exerciseId: null, targetDurationS: 1800 }),
              )
            }
          />
        ) : null
      ) : routine.trackingMode === 'general' ? (
        <Text color="textSecondary">
          Sports and other activities are tracked by time, effort and results, without an exercise
          list.
        </Text>
      ) : (
        <Button
          label="Add exercise"
          icon={Plus}
          variant="secondary"
          onPress={() =>
            router.push({ pathname: '/session/add-exercise', params: { routineId: routine.id } })
          }
        />
      )}
      <Button label="Done" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}

/** "Goblet squat", or "Goblet squat (2)" when the routine has it more than once. */
function uniqueName(items: RoutineItem[], item: RoutineItem): string {
  const base = item.exerciseName ?? 'Target';
  const same = items.filter((i) => (i.exerciseName ?? 'Target') === base);
  return same.length > 1 ? `${base} (${same.indexOf(item) + 1})` : base;
}

function ItemCard({
  item,
  place,
  nextName,
  name,
  first,
  last,
  distanceUnit,
  weightUnit,
  save,
}: {
  item: RoutineItem;
  place: SupersetPlace;
  /** The next exercise, which this one can be joined to in a superset. */
  nextName: string | null;
  name: string;
  first: boolean;
  last: boolean;
  distanceUnit: 'km' | 'mi';
  weightUnit: WeightUnit;
  save: (action: () => Promise<unknown>) => void;
}) {
  const db = useDb();
  const set = (patch: ItemTargets) => save(() => updateRoutineItem(db, item.id, patch));
  const byReps = item.measure === 'reps_weight' || item.measure === 'reps';
  const timed = item.measure === 'hold' || item.measure === 'duration';
  const colors = useColors();
  const tone = place.index !== null ? colors[plateTokens[place.index % plateTokens.length]!] : null;

  return (
    <Card style={[styles.card, tone ? { borderLeftWidth: 4, borderLeftColor: tone } : null]}>
      {place.label && place.first ? (
        <Text variant="label" style={{ color: tone ?? undefined }}>
          {`Superset ${place.label}`}
        </Text>
      ) : null}
      <View style={styles.header}>
        <Text variant="heading" style={styles.flex}>
          {name}
        </Text>
        <IconButton
          icon={ArrowUp}
          accessibilityLabel={`Move ${name} up`}
          disabled={first}
          onPress={() => save(() => moveRoutineItem(db, item.id, -1))}
        />
        <IconButton
          icon={ArrowDown}
          accessibilityLabel={`Move ${name} down`}
          disabled={last}
          onPress={() => save(() => moveRoutineItem(db, item.id, 1))}
        />
        <IconButton
          icon={Trash2}
          accessibilityLabel={`Remove ${name}`}
          onPress={() => save(() => removeRoutineItem(db, item.id))}
        />
      </View>
      {item.exerciseId ? (
        <View style={styles.fields}>
          <Field>
            <NumberField
              label="Sets"
              accessibilityLabel={`${name} sets`}
              value={item.targetSets}
              min={1}
              max={20}
              commitOnBlur
              onChange={(v) => v !== null && set({ targetSets: v })}
            />
          </Field>
          {byReps ? (
            <>
              <Field>
                <NumberField
                  label="Reps from"
                  accessibilityLabel={`${name} reps from`}
                  value={item.targetRepsMin}
                  min={1}
                  max={100}
                  commitOnBlur
                  onChange={(v) => {
                    if (v === null) return;
                    // Keep the range valid: a new "from" above "to" moves both.
                    const max = item.targetRepsMax;
                    set(
                      max !== null && v > max
                        ? { targetRepsMin: v, targetRepsMax: v }
                        : { targetRepsMin: v },
                    );
                  }}
                />
              </Field>
              <Field>
                <NumberField
                  label="Reps to"
                  accessibilityLabel={`${name} reps to`}
                  value={item.targetRepsMax}
                  min={1}
                  max={100}
                  commitOnBlur
                  onChange={(v) => {
                    if (v === null) return;
                    // A new "to" below "from" moves both.
                    const min = item.targetRepsMin;
                    set(
                      min !== null && v < min
                        ? { targetRepsMin: v, targetRepsMax: v }
                        : { targetRepsMax: v },
                    );
                  }}
                />
              </Field>
            </>
          ) : null}
          {item.measure === 'reps_weight' ? (
            <Field>
              <NumberField
                label="Weight"
                unit={weightUnit}
                accessibilityLabel={`${name} weight in ${weightUnit}`}
                value={
                  item.targetWeightG === null
                    ? null
                    : Math.round(fromGrams(item.targetWeightG, weightUnit) * 100) / 100
                }
                decimals={2}
                step={weightUnit === 'kg' ? 2.5 : 5}
                min={0}
                max={weightUnit === 'kg' ? 500 : 1100}
                commitOnBlur
                onChange={(v) => set({ targetWeightG: v === null ? null : toGrams(v, weightUnit) })}
              />
            </Field>
          ) : null}
          {timed ? (
            <Field>
              <NumberField
                label="Hold"
                unit="s"
                accessibilityLabel={`${name} hold in seconds`}
                value={item.targetHoldS}
                step={5}
                min={1}
                max={3600}
                commitOnBlur
                onChange={(v) => v !== null && set({ targetHoldS: v })}
              />
            </Field>
          ) : null}
          <Field>
            <NumberField
              label="Rest"
              unit="s"
              accessibilityLabel={`${name} rest in seconds`}
              value={item.restS}
              step={15}
              min={0}
              max={600}
              commitOnBlur
              onChange={(v) => set({ restS: v })}
            />
          </Field>
        </View>
      ) : (
        <View style={styles.fields}>
          <Field>
            <NumberField
              label="Duration"
              unit="min"
              accessibilityLabel="Target duration in minutes"
              value={item.targetDurationS === null ? null : item.targetDurationS / 60}
              min={1}
              max={600}
              onChange={(v) => set({ targetDurationS: v === null ? null : Math.round(v * 60) })}
            />
          </Field>
          <Field>
            <NumberField
              label="Distance"
              unit={distanceUnit}
              accessibilityLabel={`Target distance in ${distanceUnit}`}
              value={
                item.targetDistanceM === null
                  ? null
                  : Math.round(fromMetres(item.targetDistanceM, distanceUnit) * 100) / 100
              }
              decimals={2}
              step={0.5}
              min={0}
              max={1000}
              onChange={(v) => set({ targetDistanceM: v ? toMetres(v, distanceUnit) : null })}
            />
          </Field>
        </View>
      )}
      {nextName ? (
        <Button
          label={item.supersetNext ? 'Unlink from next' : 'Superset with next'}
          accessibilityLabel={
            item.supersetNext
              ? `Unlink ${name} from ${nextName}`
              : `Superset ${name} with ${nextName}`
          }
          icon={item.supersetNext ? Unlink2 : Link2}
          variant="ghost"
          onPress={() => save(() => setRoutineItemSuperset(db, item.id, !item.supersetNext))}
        />
      ) : null}
    </Card>
  );
}

function Field({ children }: { children: React.ReactNode }) {
  return <View style={styles.field}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  field: { flexGrow: 1, flexBasis: 140 },
});
