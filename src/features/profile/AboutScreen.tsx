import Constants from 'expo-constants';
import { ExternalLink } from 'lucide-react-native';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Card, colors, Screen, spacing, Text, touchTarget } from '@/design';
import { MEDIA_CREDIT } from '@/features/catalog';

export default function AboutScreen() {
  const version = Constants.expoConfig?.version;

  return (
    <Screen bottomSafeArea>
      <View style={styles.section}>
        <Text variant="title" accessibilityRole="header">
          FitTrack
        </Text>
        {version ? <Text color="textSecondary">Version {version}</Text> : null}
        <Text color="textSecondary">
          Everything you record stays on this device. FitTrack has no account and sends no data
          anywhere.
        </Text>
      </View>

      <Card style={styles.section}>
        <Text variant="heading" accessibilityRole="header">
          Exercise illustrations
        </Text>
        <Text>
          {`Drawings by ${MEDIA_CREDIT.creator} from the ${MEDIA_CREDIT.project} project, partly adapted from artwork by ${MEDIA_CREDIT.adaptedFrom}. Licensed under ${MEDIA_CREDIT.licence}.`}
        </Text>
        <Text color="textSecondary">{`Changes: ${MEDIA_CREDIT.changes}`}</Text>
        <Text color="textSecondary">{MEDIA_CREDIT.adaptationNotice}</Text>
        <ExternalLinkRow label="workout-guide on GitHub" url={MEDIA_CREDIT.projectUrl} />
        <ExternalLinkRow label="Everkinetic on GitHub" url={MEDIA_CREDIT.adaptedFromUrl} />
        <ExternalLinkRow label={`${MEDIA_CREDIT.licence} licence`} url={MEDIA_CREDIT.licenceUrl} />
      </Card>

      <Card style={styles.section}>
        <Text variant="heading" accessibilityRole="header">
          Exercise descriptions
        </Text>
        <Text>
          Exercise descriptions and instructions are written for FitTrack. They describe common
          technique and are not medical advice; stop if anything hurts.
        </Text>
      </Card>
    </Screen>
  );
}

function ExternalLinkRow({ label, url }: { label: string; url: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={() => {
        void Linking.openURL(url);
      }}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text color="accent">{label}</Text>
      <ExternalLink size={16} color={colors.accent} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  link: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pressed: { opacity: 0.7 },
});
