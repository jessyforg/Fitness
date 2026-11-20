import { router } from 'expo-router';
import { Pencil, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDb } from '@/db';
import { Button, ConfirmDialog, spacing, Text } from '@/design';

import { deleteSessionFromHistory } from './sessionRepository';

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

/** Edit (or finish editing) and delete, for a session already in history. */
export function CompletedSessionActions({
  sessionId,
  editing,
  onEditingChange,
}: {
  sessionId: string;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
}) {
  const db = useDb();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();

  const remove = async () => {
    setConfirming(false);
    try {
      await deleteSessionFromHistory(db, sessionId, currentTime());
      if (router.canGoBack()) router.back();
      else router.replace('/insights');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <View style={styles.actions}>
      {error ? <Text color="danger">{error}</Text> : null}
      {editing ? (
        <Button label="Done editing" onPress={() => onEditingChange(false)} />
      ) : (
        <>
          <Button
            label="Edit session"
            icon={Pencil}
            variant="secondary"
            onPress={() => onEditingChange(true)}
          />
          <Button
            label="Delete from history"
            icon={Trash2}
            variant="ghost"
            onPress={() => setConfirming(true)}
          />
        </>
      )}
      <ConfirmDialog
        visible={confirming}
        title="Delete this session?"
        message="It will be removed from your history, statistics and records. A planned day it completed becomes planned again."
        confirmLabel="Delete session"
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setConfirming(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm, marginTop: spacing.md },
});
