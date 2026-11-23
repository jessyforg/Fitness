import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDb } from '@/db';
import { Button, ConfirmDialog, spacing, Text } from '@/design';

import { cancelRestAlert } from './restAlert';
import { discardSession, finishSession } from './sessionRepository';

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

/** Finish (then the screen shows the summary) or discard (back to Track). Both ask first. */
export function SessionActions({ sessionId }: { sessionId: string }) {
  const db = useDb();
  const [confirm, setConfirm] = useState<'finish' | 'discard' | null>(null);
  const [error, setError] = useState<string>();

  const finish = async () => {
    setConfirm(null);
    try {
      await finishSession(db, sessionId, currentTime());
      void cancelRestAlert().catch(() => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const discard = async () => {
    setConfirm(null);
    try {
      await discardSession(db, sessionId, currentTime());
      void cancelRestAlert().catch(() => {});
      router.replace('/track');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <View style={styles.actions}>
      {error ? <Text color="danger">{error}</Text> : null}
      <Button label="Finish" onPress={() => setConfirm('finish')} />
      <Button label="Discard" variant="ghost" onPress={() => setConfirm('discard')} />
      <ConfirmDialog
        visible={confirm === 'finish'}
        title="Finish this session?"
        message="It will be saved to your history."
        confirmLabel="Finish session"
        onConfirm={() => void finish()}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        visible={confirm === 'discard'}
        title="Discard this session?"
        message="It will not appear in your history or statistics."
        confirmLabel="Discard session"
        destructive
        onConfirm={() => void discard()}
        onCancel={() => setConfirm(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm, marginTop: spacing.md },
});
