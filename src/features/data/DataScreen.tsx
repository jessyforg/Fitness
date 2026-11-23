import { DatabaseBackup, FileSpreadsheet, Images, RotateCcw, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useDb } from '@/db';
import { Button, Card, ConfirmDialog, Screen, spacing, Text, TextField } from '@/design';
import { backupCounts, type Backup } from '@/domain/backup';
import { formatDay, toLocalDate } from '@/domain/dates';
import { checkPhotoBackup } from '@/domain/photoBackup';
import { devicePhotoStore, exportPhotos, restorePhotos } from '@/features/body';
import { getPreferences } from '@/features/profile/preferencesRepository';

import {
  bodyCsv,
  checkBackupText,
  exportBackup,
  exportFileName,
  resetAllData,
  restoreBackup,
  sessionsCsv,
  setsCsv,
} from './dataRepository';
import { pickTextFile, shareTextFile } from './files';

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

const CONFIRM_WORD = 'RESET';

type Status = { tone: 'success' | 'danger'; text: string } | null;

/** Backup, restore, CSV export and reset. Nothing here leaves the phone unless you share it. */
export default function DataScreen() {
  const db = useDb();
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Backup | null>(null);
  const [resetText, setResetText] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const run = async (action: () => Promise<string | null>) => {
    setStatus(null);
    setBusy(true);
    try {
      const message = await action();
      if (message) setStatus({ tone: 'success', text: message });
    } catch (e) {
      setStatus({ tone: 'danger', text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };

  const backup = () =>
    run(async () => {
      const now = currentTime();
      const data = await exportBackup(db, now);
      await shareTextFile(
        exportFileName('backup', 'json', now),
        JSON.stringify(data),
        'application/json',
      );
      return null;
    });

  const chooseRestore = () =>
    run(async () => {
      const file = await pickTextFile();
      if (!file) return null;
      const check = await checkBackupText(db, file.text);
      if (!check.ok) throw new Error(check.reason);
      setPending(check.backup);
      return null;
    });

  const restore = (data: Backup) => {
    setPending(null);
    void run(async () => {
      await restoreBackup(db, data);
      return `Restored the backup from ${formatDay(toLocalDate(data.exportedAt))}.`;
    });
  };

  const backupPhotos = () =>
    run(async () => {
      const now = currentTime();
      const { backup: photos, missing } = await exportPhotos(db, devicePhotoStore, now);
      if (photos.photos.length === 0)
        return 'There are no progress photos on this phone to back up.';
      await shareTextFile(
        exportFileName('photos', 'json', now),
        JSON.stringify(photos),
        'application/json',
      );
      return missing > 0
        ? `${missing} ${missing === 1 ? 'photo is' : 'photos are'} not on this phone and were left out.`
        : null;
    });

  const restorePhotoBackup = () =>
    run(async () => {
      const file = await pickTextFile();
      if (!file) return null;
      const check = checkPhotoBackup(file.text);
      if (!check.ok) throw new Error(check.reason);
      const added = await restorePhotos(db, devicePhotoStore, check.backup, currentTime());
      return added === 0
        ? 'Every photo in that backup is already on this phone.'
        : `Restored ${added} ${added === 1 ? 'photo' : 'photos'}.`;
    });

  const csv = (kind: 'sessions' | 'sets' | 'body') =>
    run(async () => {
      const prefs = await getPreferences(db);
      const units = { weight: prefs.weightUnit, distance: prefs.distanceUnit };
      const build = { sessions: sessionsCsv, sets: setsCsv, body: bodyCsv }[kind];
      await shareTextFile(
        exportFileName(kind, 'csv', currentTime()),
        await build(db, units),
        'text/csv',
      );
      return null;
    });

  const reset = () => {
    setConfirmReset(false);
    void run(async () => {
      await resetAllData(db);
      devicePhotoStore.removeAll();
      setResetText('');
      return 'All data was deleted. FitTrack is as on a fresh install.';
    });
  };

  const counts = pending ? backupCounts(pending) : null;
  const sessionCount = pending
    ? (pending.tables.sessions?.filter((s) => s.status === 'completed').length ?? 0)
    : 0;

  return (
    <Screen bottomSafeArea>
      {status ? (
        <Text color={status.tone} accessibilityRole="alert">
          {status.text}
        </Text>
      ) : null}

      <Card style={styles.card}>
        <Text variant="heading" accessibilityRole="header">
          Backup
        </Text>
        <Text color="textSecondary">
          Saves everything except photos (sessions, plans, goals, measurements, settings) in one
          file. Keep it somewhere safe, such as Google Drive, to restore later or on a new phone.
        </Text>
        <Button
          label="Save a backup"
          icon={DatabaseBackup}
          loading={busy}
          onPress={() => void backup()}
        />
        <Button
          label="Restore from a backup"
          icon={Upload}
          variant="secondary"
          disabled={busy}
          onPress={() => void chooseRestore()}
        />
      </Card>

      <Card style={styles.card}>
        <Text variant="heading" accessibilityRole="header">
          Progress photos
        </Text>
        <Text color="textSecondary">
          Photos are not in the backup above, so it stays small. Save them to a separate file, and
          restore it after restoring your data on a new phone.
        </Text>
        <Button
          label="Back up photos"
          icon={Images}
          variant="secondary"
          disabled={busy}
          onPress={() => void backupPhotos()}
        />
        <Button
          label="Restore photos"
          icon={Upload}
          variant="secondary"
          disabled={busy}
          onPress={() => void restorePhotoBackup()}
        />
      </Card>

      <Card style={styles.card}>
        <Text variant="heading" accessibilityRole="header">
          Export to a spreadsheet
        </Text>
        <Text color="textSecondary">CSV files in your chosen units, one per kind of data.</Text>
        <Button
          label="Sessions (CSV)"
          icon={FileSpreadsheet}
          variant="secondary"
          disabled={busy}
          onPress={() => void csv('sessions')}
        />
        <Button
          label="Sets (CSV)"
          icon={FileSpreadsheet}
          variant="secondary"
          disabled={busy}
          onPress={() => void csv('sets')}
        />
        <Button
          label="Body measurements (CSV)"
          icon={FileSpreadsheet}
          variant="secondary"
          disabled={busy}
          onPress={() => void csv('body')}
        />
      </Card>

      <Card style={styles.card}>
        <Text variant="heading" accessibilityRole="header">
          Reset
        </Text>
        <Text color="textSecondary">
          Deletes all your data from this phone and starts again as a fresh install. Save a backup
          first if you might want it back.
        </Text>
        <TextField
          label={`Type ${CONFIRM_WORD} to confirm`}
          value={resetText}
          onChangeText={setResetText}
        />
        <Button
          label="Delete all data"
          icon={RotateCcw}
          variant="danger"
          disabled={busy || resetText.trim().toUpperCase() !== CONFIRM_WORD}
          onPress={() => setConfirmReset(true)}
        />
      </Card>

      <ConfirmDialog
        visible={pending !== null}
        title="Replace all data with this backup?"
        message={
          pending && counts
            ? `Backup from ${formatDay(toLocalDate(pending.exportedAt))}: ${sessionCount} finished ${
                sessionCount === 1 ? 'session' : 'sessions'
              }, ${counts.body_measurements ?? 0} measurements, ${counts.goals ?? 0} goals. Everything on this phone now, including a session in progress, is replaced.`
            : ''
        }
        confirmLabel="Restore"
        destructive
        onConfirm={() => pending && restore(pending)}
        onCancel={() => setPending(null)}
      />
      <ConfirmDialog
        visible={confirmReset}
        title="Delete all data?"
        message="This cannot be undone. Sessions, plans, goals, measurements and settings are deleted."
        confirmLabel="Delete everything"
        destructive
        onConfirm={reset}
        onCancel={() => setConfirmReset(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
});
