import { useState } from 'react';
import { View } from 'react-native';

import { ChipGroup } from '@/components';
import { useDb } from '@/db';
import {
  Button,
  Chip,
  makeStyles,
  NumberField,
  radii,
  Sheet,
  spacing,
  Text,
  useColors,
  type ColorToken,
} from '@/design';
import {
  DEFAULT_PLATES,
  formatHundredths,
  fromHundredths,
  loadBar,
  plateColour,
  toHundredths,
  type PlateColour,
} from '@/domain/plates';
import { plateSetup, type PlateSetup } from '@/domain/settings';
import type { WeightUnit } from '@/domain/units';
import { WARMUP_PRESETS, warmupSets, type WarmupPreset } from '@/domain/warmup';
import { setSetting, useSettings } from '@/features/profile/settingsRepository';

import { addWarmupSets } from './sessionDetailRepository';
import type { Save } from './trackerParts';
import type { SessionExercise } from './types';

/** Plates the user can say they own, beyond the default set. */
const PLATE_CHOICES: Record<WeightUnit, number[]> = {
  kg: [...DEFAULT_PLATES.kg, 50],
  lb: [...DEFAULT_PLATES.lb, 125],
};

const PLATE_TONE: Record<PlateColour, ColorToken> = {
  red: 'plateRed',
  blue: 'plateBlue',
  yellow: 'plateYellow',
  green: 'plateGreen',
  white: 'plateWhite',
  small: 'textMuted',
};
const PLATE_HEIGHT: Record<PlateColour, number> = {
  red: 88,
  blue: 88,
  yellow: 80,
  green: 72,
  white: 56,
  small: 40,
};

/** The working weight to plan around: the heaviest working set entered so far. */
export function workingWeightG(exercise: SessionExercise): number | null {
  const weights = exercise.sets
    .filter((s) => s.setKind === 'normal' && s.weightG !== null)
    .map((s) => s.weightG!);
  return weights.length > 0 ? Math.max(...weights) : null;
}

/** Plate calculator (barbells) and warm-up sets, for one lifting exercise of a workout. */
export function WeightToolsSheet({
  exercise,
  unit,
  visible,
  onClose,
  save,
}: {
  exercise: SessionExercise;
  unit: WeightUnit;
  visible: boolean;
  onClose: () => void;
  save: Save;
}) {
  const styles = useStyles();
  const db = useDb();
  const settings = useSettings();
  const setup = plateSetup(settings, unit);
  const barbell = exercise.equipment === 'barbell';
  const working = workingWeightG(exercise);
  const [target, setTarget] = useState<number | null>(
    working === null ? null : toHundredths(working, unit) / 100,
  );
  const targetH = target === null ? null : Math.round(target * 100);

  const smallest = Math.min(...setup.plates);
  const increment = barbell
    ? Number.isFinite(smallest)
      ? smallest * 2
      : 250
    : unit === 'kg'
      ? 200
      : 500;
  const warmups =
    targetH === null
      ? []
      : warmupSets(
          targetH,
          barbell ? setup.bar : 0,
          increment,
          WARMUP_PRESETS[settings.warmup].steps,
        );

  const saveSetup = (next: PlateSetup) =>
    void setSetting(db, unit === 'kg' ? 'platesKg' : 'platesLb', next);

  return (
    <Sheet visible={visible} title="Plates and warm-up" onClose={onClose}>
      <Text color="textSecondary">{exercise.name}</Text>
      <NumberField
        label="Working weight"
        unit={unit}
        value={target}
        decimals={2}
        step={unit === 'kg' ? 2.5 : 5}
        min={0}
        max={unit === 'kg' ? 1000 : 2200}
        onChange={setTarget}
      />

      {barbell && targetH !== null ? (
        <PlateView target={targetH} setup={setup} unit={unit} />
      ) : null}

      <View style={styles.section}>
        <Text variant="heading" accessibilityRole="header">
          Warm-up sets
        </Text>
        <ChipGroup
          label="Warm-up"
          options={Object.entries(WARMUP_PRESETS).map(([value, p]) => ({
            value,
            label: p.label,
          }))}
          selected={[settings.warmup]}
          accessibilityPrefix="Warm-up: "
          onToggle={(v) => void setSetting(db, 'warmup', v as WarmupPreset)}
        />
        {targetH === null ? (
          <Text color="textMuted">Enter a working weight to plan warm-ups.</Text>
        ) : warmups.length === 0 ? (
          <Text color="textMuted">This weight needs no warm-up sets.</Text>
        ) : (
          <>
            {warmups.map((w, i) => (
              <Text key={i}>
                {`${w.percent === 0 ? 'Bar' : `${w.percent}%`} · ${formatHundredths(w.weight)} ${unit} × ${w.reps}`}
              </Text>
            ))}
            <Button
              label={`Add ${warmups.length} warm-up ${warmups.length === 1 ? 'set' : 'sets'}`}
              onPress={() => {
                save(() =>
                  addWarmupSets(
                    db,
                    exercise.id,
                    warmups.map((w) => ({
                      weightG: fromHundredths(w.weight, unit),
                      reps: w.reps,
                    })),
                  ),
                );
                onClose();
              }}
            />
          </>
        )}
      </View>

      {barbell ? (
        <View style={styles.section}>
          <Text variant="heading" accessibilityRole="header">
            Your bar and plates
          </Text>
          <NumberField
            label="Bar"
            unit={unit}
            value={setup.bar / 100}
            decimals={2}
            step={5}
            min={0}
            max={unit === 'kg' ? 50 : 110}
            commitOnBlur
            onChange={(v) => saveSetup({ ...setup, bar: Math.round((v ?? 0) * 100) })}
          />
          <Text variant="label" color="textSecondary">
            Plates you have
          </Text>
          <View style={styles.chips}>
            {PLATE_CHOICES[unit].map((p) => {
              const owned = setup.plates.includes(p);
              return (
                <Chip
                  key={p}
                  label={`${formatHundredths(p)} ${unit}`}
                  selected={owned}
                  accessibilityLabel={`Plate ${formatHundredths(p)} ${unit}`}
                  onPress={() =>
                    saveSetup({
                      ...setup,
                      plates: owned
                        ? setup.plates.filter((x) => x !== p)
                        : [...setup.plates, p].sort((a, b) => b - a),
                    })
                  }
                />
              );
            })}
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

/** A drawn barbell end with the plates for one side, and the same in words. */
function PlateView({
  target,
  setup,
  unit,
}: {
  target: number;
  setup: PlateSetup;
  unit: WeightUnit;
}) {
  const styles = useStyles();
  const colors = useColors();
  const load = loadBar(target, setup.bar, setup.plates);
  const side = load.perSide.map(formatHundredths).join(' + ');

  let summary: string;
  if (load.belowBar) summary = `Lighter than the bar (${formatHundredths(setup.bar)} ${unit}).`;
  else if (load.perSide.length === 0)
    summary = `Just the bar (${formatHundredths(setup.bar)} ${unit}).`;
  else summary = `Each side: ${side} ${unit}`;

  return (
    <View style={styles.plates}>
      <View style={styles.bar} accessible accessibilityLabel={summary} accessibilityRole="image">
        <View style={styles.sleeveStop} />
        {load.perSide.map((p, i) => {
          const colour = plateColour(p, unit);
          return (
            <View
              key={i}
              style={[
                styles.plate,
                { height: PLATE_HEIGHT[colour], backgroundColor: colors[PLATE_TONE[colour]] },
              ]}
            />
          );
        })}
        <View style={styles.sleeve} />
      </View>
      <Text variant="numeric">{summary}</Text>
      <Text color="textSecondary">
        {`Bar ${formatHundredths(setup.bar)} ${unit} · loaded ${formatHundredths(load.total)} ${unit}`}
      </Text>
      {load.shortBy > 0 ? (
        <Text color="warning">
          {`Your plates can't make ${formatHundredths(target)} ${unit}; this is ${formatHundredths(load.shortBy)} ${unit} lighter.`}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  plates: { gap: spacing.sm },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 96,
    gap: 3,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: c.surfaceRaised,
  },
  sleeveStop: { width: 6, height: 28, borderRadius: 2, backgroundColor: c.controlBorder },
  plate: { width: 14, borderRadius: 3 },
  sleeve: { flex: 1, height: 10, borderRadius: 2, backgroundColor: c.controlBorder },
}));
