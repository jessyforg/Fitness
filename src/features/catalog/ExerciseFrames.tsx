import { Dumbbell } from 'lucide-react-native';
import { Image, Linking, Pressable, View } from 'react-native';

import { iconSize, makeStyles, touchTarget, radii, spacing, useColors, Text } from '@/design';

import { exerciseFrames, MEDIA_CREDIT } from './exerciseMedia';

/** The three movement frames of an exercise. The licence credit is in the library footer. */
export function ExerciseFrames({ name, mediaUri }: { name: string; mediaUri: string | null }) {
  const styles = useStyles();
  const frames = exerciseFrames(mediaUri);
  if (!frames) return null;

  return (
    <View style={styles.container}>
      <View style={styles.frames}>
        {frames.map((source, index) => (
          <View key={index} style={styles.frame}>
            <Image
              source={source}
              style={styles.image}
              resizeMode="contain"
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${name}, position ${index + 1} of ${frames.length}`}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * The attribution CC BY-SA 4.0 requires for the drawings: creator, source, that they were
 * changed, and the licence (tapping opens it). Shown once, at the end of the exercise library.
 */
export function DrawingCreditLine() {
  const styles = useStyles();
  const text = `Exercise drawings: ${MEDIA_CREDIT.creator}, after ${MEDIA_CREDIT.adaptedFrom}, resized, ${MEDIA_CREDIT.licence}`;
  return (
    <View style={styles.creditRow}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={text}
        onPress={() => {
          void Linking.openURL(MEDIA_CREDIT.licenceUrl);
        }}
        style={[styles.credit, styles.creditText]}
      >
        <Text variant="caption" color="textMuted">
          {`Exercise drawings: ${MEDIA_CREDIT.creator}, after ${MEDIA_CREDIT.adaptedFrom} · resized · ${MEDIA_CREDIT.licence}`}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Exercise drawings source"
        onPress={() => {
          void Linking.openURL(MEDIA_CREDIT.projectUrl);
        }}
        style={styles.credit}
      >
        <Text variant="caption" color="textMuted">
          Source
        </Text>
      </Pressable>
    </View>
  );
}

/** List thumbnail: the first frame, or a neutral icon. Decorative, so hidden from screen readers. */
export function ExerciseThumbnail({ mediaUri }: { mediaUri: string | null }) {
  const styles = useStyles();
  const colors = useColors();
  const first = exerciseFrames(mediaUri)?.[0];
  return (
    <View
      style={styles.thumb}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {first ? (
        <Image
          testID="exercise-thumbnail"
          source={first}
          style={styles.thumbImage}
          resizeMode="contain"
        />
      ) : (
        <Dumbbell size={iconSize.md} color={colors.textMuted} />
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  container: { gap: spacing.sm },
  // Three equal squares; on very narrow screens they shrink rather than wrap unevenly.
  frames: { flexDirection: 'row', gap: spacing.sm },
  frame: {
    flex: 1,
    aspectRatio: 1,
    backgroundColor: c.surface,
    borderColor: c.border,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.xs,
  },
  image: { width: '100%', height: '100%' },
  credit: { minHeight: touchTarget, justifyContent: 'center', paddingVertical: spacing.sm },
  creditRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  creditText: { flex: 1 },
  thumb: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radii.sm,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: { width: touchTarget - 4, height: touchTarget - 4 },
}));
