import * as ImagePicker from 'expo-image-picker';
import { Camera, ImagePlus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';

import { useDb, useQuery } from '@/db';
import {
  Button,
  Card,
  ConfirmDialog,
  makeStyles,
  radii,
  SectionHeader,
  Sheet,
  spacing,
  stateOpacity,
  Text,
} from '@/design';
import { formatDay } from '@/domain/dates';

import { devicePhotoStore } from './photoFiles';
import { addPhoto, deletePhoto, listPhotos, type ProgressPhoto } from './photoRepository';

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

const PAGE = 12;
const PICKER: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [3, 4],
  quality: 0.7,
};

function daysBetween(a: string, b: string): number {
  return Math.round(
    Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000,
  );
}

/** Body: progress photos kept privately on the phone; pick two to see them side by side. */
export function ProgressPhotos({ today }: { today: string }) {
  const styles = useStyles();
  const db = useDb();
  const photos = useQuery((d) => listPhotos(d), [], ['progress_photos']);
  const [selected, setSelected] = useState<string[]>([]);
  const [shown, setShown] = useState(PAGE);
  const [comparing, setComparing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string>();
  const list = photos.data ?? [];
  const chosen = selected
    .map((id) => list.find((p) => p.id === id))
    .filter((p): p is ProgressPhoto => p !== undefined);

  const add = async (source: 'camera' | 'library') => {
    setError(undefined);
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError('FitTrack needs the camera to take a photo. Allow it in Android settings.');
          return;
        }
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(PICKER)
          : await ImagePicker.launchImageLibraryAsync(PICKER);
      const asset = result.canceled ? null : result.assets[0];
      if (!asset) return;
      await addPhoto(
        db,
        devicePhotoStore,
        {
          sourceUri: asset.uri,
          width: asset.width || null,
          height: asset.height || null,
          localDate: today,
        },
        currentTime(),
      );
    } catch (e) {
      setError(`The photo was not saved: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const toggle = (id: string) =>
    setSelected((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s.slice(-1), id].slice(-2),
    );

  return (
    <>
      <SectionHeader title="Progress photos" />
      <Card style={styles.card}>
        <View style={styles.actions}>
          <View style={styles.flex}>
            <Button
              label="Take photo"
              icon={Camera}
              variant="secondary"
              onPress={() => void add('camera')}
            />
          </View>
          <View style={styles.flex}>
            <Button
              label="Choose photo"
              icon={ImagePlus}
              variant="secondary"
              onPress={() => void add('library')}
            />
          </View>
        </View>
        {error ? (
          <Text color="danger" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
        {list.length === 0 ? (
          <Text color="textSecondary">
            Photos stay on this phone. Take one now and again in a few weeks to see the change.
          </Text>
        ) : (
          <>
            <Text variant="caption" color="textMuted">
              Tap two photos to compare them.
            </Text>
            <View style={styles.grid}>
              {list.slice(0, shown).map((p) => (
                <PhotoTile
                  key={p.id}
                  photo={p}
                  today={today}
                  selected={selected.includes(p.id)}
                  onPress={() => toggle(p.id)}
                />
              ))}
            </View>
            {list.length > shown ? (
              <Button label="Show more" variant="ghost" onPress={() => setShown(shown + PAGE)} />
            ) : null}
            {chosen.length === 2 ? (
              <Button label="Compare" onPress={() => setComparing(true)} />
            ) : null}
            {chosen.length > 0 ? (
              <Button
                label={chosen.length === 1 ? 'Delete photo' : 'Delete 2 photos'}
                icon={Trash2}
                variant="ghost"
                onPress={() => setDeleting(true)}
              />
            ) : null}
          </>
        )}
      </Card>

      {comparing && chosen.length === 2 ? (
        <Sheet visible title="Compare" onClose={() => setComparing(false)}>
          <CompareView photos={chosen} today={today} />
        </Sheet>
      ) : null}
      <ConfirmDialog
        visible={deleting}
        title={chosen.length === 1 ? 'Delete this photo?' : 'Delete these photos?'}
        message="They are removed from this phone. A photo backup you saved keeps its copy."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          setDeleting(false);
          const doomed = chosen;
          setSelected([]);
          void (async () => {
            for (const p of doomed) await deletePhoto(db, devicePhotoStore, p);
          })().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
        }}
        onCancel={() => setDeleting(false)}
      />
    </>
  );
}

function PhotoTile({
  photo,
  today,
  selected,
  onPress,
}: {
  photo: ProgressPhoto;
  today: string;
  selected: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  const present = devicePhotoStore.exists(photo.fileName);
  const day = formatDay(photo.localDate, today);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={`Photo from ${day}`}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View style={[styles.frame, selected && styles.frameSelected]}>
        {present ? (
          <Image source={{ uri: devicePhotoStore.uri(photo.fileName) }} style={styles.image} />
        ) : (
          <Text variant="caption" color="textMuted" style={styles.missing}>
            Not on this phone
          </Text>
        )}
      </View>
      <Text variant="caption" color={selected ? 'accent' : 'textSecondary'}>
        {day}
      </Text>
    </Pressable>
  );
}

function CompareView({ photos, today }: { photos: ProgressPhoto[]; today: string }) {
  const styles = useStyles();
  const [older, newer] = [...photos].sort(
    (a, b) => a.localDate.localeCompare(b.localDate) || a.takenAt - b.takenAt,
  );
  const days = daysBetween(older!.localDate, newer!.localDate);
  return (
    <>
      <Text color="textSecondary">
        {days === 0 ? 'Same day' : `${days} ${days === 1 ? 'day' : 'days'} apart`}
      </Text>
      <View style={styles.compare}>
        {[older!, newer!].map((p) => (
          <View key={p.id} style={styles.flex}>
            <View style={styles.frame}>
              {devicePhotoStore.exists(p.fileName) ? (
                <Image
                  source={{ uri: devicePhotoStore.uri(p.fileName) }}
                  style={styles.image}
                  accessibilityLabel={`Photo from ${formatDay(p.localDate, today)}`}
                />
              ) : null}
            </View>
            <Text variant="heading">{formatDay(p.localDate, today)}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

const useStyles = makeStyles((c) => ({
  card: { gap: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1, gap: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { width: '31%', gap: spacing.xs },
  pressed: { opacity: stateOpacity.pressed },
  frame: {
    aspectRatio: 3 / 4,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: c.surfaceRaised,
    borderWidth: 2,
    borderColor: c.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameSelected: { borderColor: c.accent },
  image: { width: '100%', height: '100%' },
  missing: { textAlign: 'center', padding: spacing.xs },
  compare: { flexDirection: 'row', gap: spacing.sm },
}));
