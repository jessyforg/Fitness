import { router } from 'expo-router';
import { Dumbbell } from 'lucide-react-native';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { colors, radii, spacing, Text, touchTarget } from '@/design';

import { exerciseFrames, MEDIA_CREDIT } from './exerciseMedia';

/** The three movement frames of an exercise, with the credit the licence requires. */
export function ExerciseFrames({ name, mediaUri }: { name: string; mediaUri: string | null }) {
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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Illustration credits: ${MEDIA_CREDIT.creator}, ${MEDIA_CREDIT.licence}`}
        onPress={() => router.push('/about')}
        style={styles.credit}
        hitSlop={8}
      >
        <Text variant="caption" color="textMuted">
          {`Illustration: ${MEDIA_CREDIT.creator}, after ${MEDIA_CREDIT.adaptedFrom} · ${MEDIA_CREDIT.licence}`}
        </Text>
      </Pressable>
    </View>
  );
}

/** List thumbnail: the first frame, or a neutral icon. Decorative, so hidden from screen readers. */
export function ExerciseThumbnail({ mediaUri }: { mediaUri: string | null }) {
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
        <Dumbbell size={20} color={colors.textMuted} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  // Wraps to fewer columns at large font scales or narrow screens instead of overflowing.
  frames: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  frame: {
    flexGrow: 1,
    flexBasis: 96,
    aspectRatio: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.xs,
  },
  image: { width: '100%', height: '100%' },
  credit: { minHeight: touchTarget / 2, justifyContent: 'center' },
  thumb: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: { width: touchTarget - 4, height: touchTarget - 4 },
});
