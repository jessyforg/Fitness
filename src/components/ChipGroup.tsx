import { ScrollView, StyleSheet, View } from 'react-native';

import { Chip, spacing, Text } from '@/design';

export type ChipOption = { value: string; label: string };

export type ChipGroupProps = {
  label: string;
  options: ChipOption[];
  selected: string[];
  onToggle: (value: string) => void;
  /** One horizontal scrolling row instead of wrapping lines. */
  scroll?: boolean;
  /** Prefix for each chip's spoken name when several groups share labels ("Primary: "). */
  accessibilityPrefix?: string;
  error?: string;
};

export function ChipGroup({
  label,
  options,
  selected,
  onToggle,
  scroll = false,
  accessibilityPrefix,
  error,
}: ChipGroupProps) {
  const chips = options.map((option) => (
    <Chip
      key={option.value}
      label={option.label}
      selected={selected.includes(option.value)}
      onPress={() => onToggle(option.value)}
      accessibilityLabel={accessibilityPrefix ? `${accessibilityPrefix}${option.label}` : undefined}
    />
  ));

  return (
    <View style={styles.group}>
      <Text variant="label" color="textSecondary" accessibilityRole="header">
        {label}
      </Text>
      {scroll ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
          keyboardShouldPersistTaps="handled"
        >
          {chips}
        </ScrollView>
      ) : (
        <View style={[styles.row, styles.wrap]}>{chips}</View>
      )}
      {error ? (
        <Text variant="label" color="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  // Vertical padding leaves room for the chips' enlarged touch areas.
  row: { gap: spacing.sm, paddingVertical: spacing.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
