import { TextInput, View } from 'react-native';

import { Text } from './Text';
import { makeStyles, useColors } from './theme';
import { radii, spacing, touchTarget, typography } from './tokens';

export type TextFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  /** Shown under the field and announced with it. */
  error?: string;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
  /** Hide the visible label (e.g. a search box); screen readers still get it. */
  labelHidden?: boolean;
  onBlur?: () => void;
};

export function TextField({
  label,
  value,
  onChangeText,
  error,
  placeholder,
  multiline = false,
  maxLength,
  labelHidden = false,
  onBlur,
}: TextFieldProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.container}>
      {labelHidden ? null : (
        <Text variant="label" color="textSecondary">
          {label}
        </Text>
      )}
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error}
        value={value}
        onChangeText={onChangeText}
        onBlur={onBlur}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        multiline={multiline}
        maxLength={maxLength}
        style={[styles.input, multiline && styles.multiline, error ? styles.inputError : null]}
      />
      {error ? (
        <Text variant="label" color="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  container: { gap: spacing.xs },
  input: {
    ...typography.body,
    minHeight: touchTarget,
    color: c.textPrimary,
    backgroundColor: c.surfaceRaised,
    borderColor: c.controlBorder,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  inputError: { borderColor: c.danger },
}));
