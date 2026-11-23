import { Minus, Plus, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { parseDecimal } from '@/lib/parseDecimal';

import { Text } from './Text';
import { makeStyles, useColors } from './theme';
import { iconSize, radii, spacing, stateOpacity, touchTarget, typography } from './tokens';

export type NumberFieldProps = {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  decimals?: number;
  /** Spoken name when the visible label is not unique on screen (e.g. "Set 2 reps"). */
  accessibilityLabel?: string;
  /**
   * Report typed values only when the field is left (steppers still report at once). For
   * values whose in-between states would be invalid, such as a rep range being retyped.
   */
  commitOnBlur?: boolean;
  /**
   * Just the box: no visible label and no −/+ buttons, for tables such as a workout's sets,
   * where the column heading names the value. The spoken name still comes from the label.
   */
  compact?: boolean;
};

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min?: number, max?: number): number {
  if (min !== undefined && value < min) return min;
  if (max !== undefined && value > max) return max;
  return value;
}

function format(value: number | null): string {
  return value === null ? '' : String(value);
}

/** Numeric input with −/+ steppers. Typing never produces NaN; invalid text reports null. */
export function NumberField({
  label,
  value,
  onChange,
  step = 1,
  min,
  max,
  unit,
  decimals = 0,
  accessibilityLabel,
  commitOnBlur = false,
  compact = false,
}: NumberFieldProps) {
  const styles = useStyles();
  const colors = useColors();
  const spokenName = accessibilityLabel ?? (unit ? `${label} in ${unit}` : label);
  // The text is the source of truth while the user edits: it keeps partial entries such as
  // "62," and is never overwritten by a value that arrives while the field is focused
  // (a reload of an earlier keystroke's write can arrive after later keystrokes).
  const [text, setText] = useState(format(value));
  const [prevValue, setPrevValue] = useState(value);
  const [focused, setFocused] = useState(false);

  // Show a value changed elsewhere (another device row, a reset) when not editing.
  // Adjusting state during render avoids an extra effect pass.
  if (value !== prevValue) {
    setPrevValue(value);
    if (!focused && parseDecimal(text) !== value) setText(format(value));
  }

  // A commitOnBlur edit is saved even if the screen closes before the field loses focus.
  const unsaved = useRef<(() => void) | null>(null);
  useEffect(() => () => unsaved.current?.(), []);

  const emit = (next: number | null) => {
    unsaved.current = null;
    setText(format(next));
    onChange(next);
  };

  /** What leaving the field would commit; for commitOnBlur, it also runs on unmount. */
  const settle = (raw: string) => {
    if (commitOnBlur && raw.trim() === '') return { settled: null, changed: value !== null };
    const parsed = parseDecimal(raw);
    if (parsed === null) return null;
    const settled = clamp(roundTo(parsed, decimals), min, max);
    return { settled, changed: commitOnBlur ? settled !== value : settled !== parsed };
  };

  const handleText = (next: string) => {
    setText(next);
    if (!commitOnBlur) {
      onChange(parseDecimal(next));
      return;
    }
    unsaved.current = () => {
      const result = settle(next);
      if (result?.changed) onChange(result.settled);
    };
  };

  // Typing reports raw values so partial input works; leaving the field enforces
  // the min/max/decimals contract. Invalid text stays visible for the user to fix.
  const handleBlur = () => {
    setFocused(false);
    unsaved.current = null;
    const result = settle(text);
    if (!result) return;
    setText(format(result.settled));
    if (result.changed) onChange(result.settled);
  };

  // Steps from what is on screen, not from `value`, so taps faster than a save all count.
  const current = parseDecimal(text) ?? value;
  const stepBy = (direction: 1 | -1) => {
    const base = current ?? min ?? 0;
    const next = current === null && direction === -1 ? base : base + direction * step;
    emit(clamp(roundTo(next, decimals), min, max));
  };

  const atMin = current !== null && min !== undefined && current <= min;
  const atMax = current !== null && max !== undefined && current >= max;

  const input = (
    <TextInput
      accessibilityLabel={spokenName}
      value={text}
      onChangeText={handleText}
      onFocus={() => setFocused(true)}
      onBlur={handleBlur}
      keyboardType="decimal-pad"
      inputMode="decimal"
      selectTextOnFocus
      style={compact ? styles.compactInput : styles.input}
      placeholder="–"
      placeholderTextColor={colors.textMuted}
    />
  );
  if (compact) return input;

  return (
    <View style={styles.container}>
      <Text variant="label" color="textSecondary">
        {unit ? `${label} (${unit})` : label}
      </Text>
      <View style={styles.row}>
        <StepButton
          icon={Minus}
          label={`Decrease ${spokenName}`}
          disabled={atMin}
          onPress={() => stepBy(-1)}
        />
        {input}
        <StepButton
          icon={Plus}
          label={`Increase ${spokenName}`}
          disabled={atMax}
          onPress={() => stepBy(1)}
        />
      </View>
    </View>
  );
}

type StepButtonProps = {
  icon: LucideIcon;
  label: string;
  disabled: boolean;
  onPress: () => void;
};

function StepButton({ icon: Icon, label, disabled, onPress }: StepButtonProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.step,
        disabled && styles.stepDisabled,
        pressed && styles.stepPressed,
      ]}
    >
      <Icon size={iconSize.md} color={colors.textPrimary} />
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  container: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
    ...typography.numeric,
    flex: 1,
    minHeight: touchTarget,
    color: c.textPrimary,
    backgroundColor: c.surfaceRaised,
    borderColor: c.controlBorder,
    borderWidth: 1,
    borderRadius: radii.md,
    textAlign: 'center',
    paddingVertical: spacing.xs,
  },
  step: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radii.md,
    backgroundColor: c.surfaceRaised,
    borderColor: c.controlBorder,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactInput: {
    ...typography.heading,
    minHeight: touchTarget,
    minWidth: 0,
    color: c.textPrimary,
    backgroundColor: c.surfaceRaised,
    borderColor: c.controlBorder,
    borderWidth: 1,
    borderRadius: radii.sm,
    textAlign: 'center',
    paddingHorizontal: spacing.xs,
    paddingVertical: 0,
  },
  stepDisabled: { opacity: stateOpacity.disabled },
  stepPressed: { backgroundColor: c.border },
}));
