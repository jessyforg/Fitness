import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { Text } from './Text';
import { makeStyles } from './theme';
import { radii, spacing } from './tokens';

export type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Confirmation for consequential actions. Back button and backdrop both cancel. */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const styles = useStyles();
  // Only the first answer counts until the dialog is reopened, so a fast double tap
  // during the fade-out cannot run a destructive action twice.
  const [answered, setAnswered] = useState(false);
  const [prevVisible, setPrevVisible] = useState(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) setAnswered(false);
  }

  const answerWith = (handler: () => void) => () => {
    if (answered) return;
    setAnswered(true);
    handler();
  };
  const confirm = answerWith(onConfirm);
  const cancel = answerWith(onCancel);

  return (
    <Modal
      testID="confirm-dialog"
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={cancel}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss dialog"
          style={StyleSheet.absoluteFill}
          onPress={cancel}
        />
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          <Text color="textSecondary">{message}</Text>
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button label="Cancel" variant="secondary" onPress={cancel} />
            </View>
            <View style={styles.action}>
              <Button
                label={confirmLabel}
                variant={destructive ? 'danger' : 'primary'}
                onPress={confirm}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((c) => ({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  dialog: {
    backgroundColor: c.surfaceRaised,
    borderColor: c.border,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: spacing.md,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  action: { flexGrow: 1, flexBasis: 120 },
}));
