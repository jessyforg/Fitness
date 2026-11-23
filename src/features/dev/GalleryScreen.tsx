import { Dumbbell, Play, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { EmptyState, ErrorState, LoadingState } from '@/components';
import {
  Button,
  Card,
  Chip,
  type ColorToken,
  ConfirmDialog,
  iconSize,
  ListRow,
  makeStyles,
  NumberField,
  typography,
  radii,
  Screen,
  spacing,
  palettes,
  useColors,
  Text,
  type TextVariant,
} from '@/design';

const swatches = Object.keys(palettes.dark) as ColorToken[];
const variants = Object.keys(typography) as TextVariant[];

/** Development-only page showing every design-system primitive in each state. */
export default function GalleryScreen() {
  const styles = useStyles();
  const colors = useColors();
  const [weight, setWeight] = useState<number | null>(62.5);
  const [chip, setChip] = useState('Strength');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [lastAction, setLastAction] = useState('none');

  return (
    <Screen title="Component gallery" bottomSafeArea>
      <Section title="Colours">
        <View style={styles.swatches}>
          {swatches.map((name) => (
            <View key={name} style={styles.swatch}>
              <View style={[styles.swatchColor, { backgroundColor: colors[name] }]} />
              <Text variant="caption" color="textSecondary">
                {name}
              </Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="Typography">
        {variants.map((variant) => (
          <Text key={variant} variant={variant}>
            {variant} 123.4
          </Text>
        ))}
      </Section>

      <Section title="Buttons">
        <Button label="Primary" icon={Play} onPress={() => setLastAction('primary')} />
        <Button label="Secondary" variant="secondary" onPress={() => setLastAction('secondary')} />
        <Button label="Ghost" variant="ghost" onPress={() => setLastAction('ghost')} />
        <Button label="Disabled" disabled onPress={() => setLastAction('disabled')} />
        <Button label="Loading" loading onPress={() => setLastAction('loading')} />
        <Text color="textSecondary">Last pressed: {lastAction}</Text>
      </Section>

      <Section title="Number field">
        <NumberField
          label="Weight"
          unit="kg"
          value={weight}
          onChange={setWeight}
          min={0}
          max={500}
          step={2.5}
          decimals={1}
        />
        <Text color="textSecondary">Value: {weight === null ? 'empty' : String(weight)}</Text>
      </Section>

      <Section title="Chips">
        <View style={styles.row}>
          {['Strength', 'Cardio', 'Mobility'].map((label) => (
            <Chip
              key={label}
              label={label}
              selected={chip === label}
              onPress={() => setChip(label)}
            />
          ))}
        </View>
      </Section>

      <Section title="List row">
        <Card>
          <ListRow
            title="Bench press"
            subtitle="Chest · Barbell"
            left={<Dumbbell size={iconSize.md} color={colors.textSecondary} />}
            onPress={() => setLastAction('list row')}
          />
        </Card>
      </Section>

      <Section title="Confirm dialog">
        <Button
          label="Discard session"
          variant="danger"
          icon={Trash2}
          onPress={() => setDialogOpen(true)}
        />
        <ConfirmDialog
          visible={dialogOpen}
          title="Discard session?"
          message="This removes the session and its sets. This cannot be undone."
          confirmLabel="Discard"
          destructive
          onConfirm={() => {
            setDialogOpen(false);
            setLastAction('confirmed discard');
          }}
          onCancel={() => {
            setDialogOpen(false);
            setLastAction('cancelled discard');
          }}
        />
      </Section>

      <Section title="States">
        <Card>
          <EmptyState icon={Dumbbell} title="Empty state" message="Shown when there is no data." />
        </Card>
        <Card>
          <LoadingState />
        </Card>
        <Card>
          <ErrorState message="Example error message." onRetry={() => setLastAction('retry')} />
        </Card>
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  section: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  swatch: { width: 96, gap: spacing.xs },
  swatchColor: {
    height: 40,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: c.border,
  },
}));
