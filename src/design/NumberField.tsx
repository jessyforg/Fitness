import { Minus, Plus, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { parseDecimal } from '@/lib/parseDecimal';

import { Text } from './Text';
import { colors, radii, spacing, touchTarget, typography } from './tokens';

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
}: NumberFieldProps) {
  const spokenName = accessibilityLabel ?? (unit ? `${label} in ${unit}` : label);
  // Local text keeps partial entries such as "62," that a number cannot represent.
  const [text, setText] = useState(format(value));
  const [prevValue, setPrevValue] = useState(value);

  // When the value changes from outside (stepper, reset), show it, unless the text
  // already means that value. Adjusting state during render avoids an extra effect pass.
  if (value !== prevValue) {
    setPrevValue(value);
    if (parseDecimal(text) !== value) setText(format(value));
  }

  const handleText = (next: string) => {
    setText(next);
    onChange(parseDecimal(next));
  };

  // Typing reports raw values so partial input works; leaving the field enforces
  // the min/max/decimals contract. Invalid text stays visible for the user to fix.
  const handleBlur = () => {
    const parsed = parseDecimal(text);
    if (parsed === null) return;
    const settled = clamp(roundTo(parsed, decimals), min, max);
    setText(format(settled));
    if (settled !== parsed) onChange(settled);
  };

  const stepBy = (direction: 1 | -1) => {
    const base = value ?? min ?? 0;
    const next = value === null && direction === -1 ? base : base + direction * step;
    onChange(clamp(roundTo(next, decimals), min, max));
  };

  const atMin = value !== null && min !== undefined && value <= min;
  const atMax = value !== null && max !== undefined && value >= max;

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
        <TextInput
          accessibilityLabel={spokenName}
          value={text}
          onChangeText={handleText}
          onBlur={handleBlur}
          keyboardType="decimal-pad"
          inputMode="decimal"
          selectTextOnFocus
          style={styles.input}
          placeholder="–"
          placeholderTextColor={colors.textMuted}
        />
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
      <Icon size={22} color={colors.textPrimary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
    ...typography.numeric,
    flex: 1,
    minHeight: touchTarget,
    color: colors.textPrimary,
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.md,
    textAlign: 'center',
    paddingVertical: spacing.xs,
  },
  step: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDisabled: { opacity: 0.35 },
  stepPressed: { backgroundColor: colors.border },
});
