import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ChartCard, ChipGroup, ErrorState, type ChartPoint } from '@/components';
import { useDb, useQuery } from '@/db';
import {
  Button,
  Card,
  colors,
  ConfirmDialog,
  NumberField,
  Screen,
  spacing,
  Text,
  touchTarget,
} from '@/design';
import {
  BODY_METRIC_LABELS,
  BODY_METRICS,
  bodyUnit,
  fromStored,
  toStored,
  type BodyMetric,
  type BodyUnits,
} from '@/domain/body';
import { addDays, formatDay } from '@/domain/dates';
import { formatNumber } from '@/domain/units';
import { getPreferences } from '@/features/profile/preferencesRepository';
import { useToday } from '@/features/sessions';

import {
  addMeasurement,
  deleteMeasurement,
  listMeasurements,
  type Measurement,
} from './bodyRepository';

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

const METRIC_OPTIONS = BODY_METRICS.map((m) => ({ value: m, label: BODY_METRIC_LABELS[m] }));
const RECENT_DAYS = 7;
const CHART_POINTS = 20;
/** Measurements listed at a time; years of daily weigh-ins would otherwise all render. */
const LIST_PAGE = 30;

/** Log body weight and measurements; see their history as a chart and a list. */
export default function BodyScreen() {
  const db = useDb();
  const today = useToday();
  const [metric, setMetric] = useState<BodyMetric>('weight');
  const [value, setValue] = useState<number | null>(null);
  const [date, setDate] = useState(today);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState<string>();
  const [deleting, setDeleting] = useState<Measurement | null>(null);
  const [shown, setShown] = useState(LIST_PAGE);
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  const entries = useQuery((d) => listMeasurements(d, metric), [metric], ['body_measurements']);
  const units: BodyUnits = {
    weight: prefs.data?.weightUnit ?? 'kg',
    distance: prefs.data?.distanceUnit ?? 'km',
  };
  const unit = bodyUnit(metric, units);
  const show = (m: Measurement) =>
    `${formatNumber(fromStored(m.metric, m.value, units), 1)} ${unit}`;

  const save = async () => {
    setError(undefined);
    setSaved(undefined);
    if (value === null) {
      setError('Enter a value');
      return;
    }
    try {
      await addMeasurement(
        db,
        { metric, value: toStored(metric, value, units), localDate: date },
        currentTime(),
      );
      setValue(null);
      setSaved(`Saved ${BODY_METRIC_LABELS[metric].toLowerCase()} for ${formatDay(date, today)}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const days = Array.from({ length: RECENT_DAYS }, (_, i) => addDays(today, -i));
  const dayLabel = (d: string) =>
    d === today ? 'Today' : d === addDays(today, -1) ? 'Yesterday' : formatDay(d, today);
  const list = entries.data ?? [];
  const points: ChartPoint[] = list.slice(-CHART_POINTS).map((m, i, all) => {
    const v = Math.round(fromStored(m.metric, m.value, units) * 10) / 10;
    return {
      label: i === 0 || i === all.length - 1 ? formatDay(m.localDate).slice(4) : '',
      name: formatDay(m.localDate, today),
      value: v,
      valueText: show(m),
    };
  });

  return (
    <Screen bottomSafeArea>
      <ChipGroup
        label="Measurement"
        scroll
        options={METRIC_OPTIONS}
        selected={[metric]}
        onToggle={(v) => {
          setMetric(v as BodyMetric);
          setShown(LIST_PAGE);
          setValue(null);
          setError(undefined);
        }}
      />
      <Card style={styles.card}>
        <NumberField
          label={BODY_METRIC_LABELS[metric]}
          unit={unit}
          accessibilityLabel={`${BODY_METRIC_LABELS[metric]} in ${unit}`}
          value={value}
          decimals={1}
          step={metric === 'weight' ? 0.5 : 0.5}
          min={0}
          max={1000}
          onChange={setValue}
        />
        <ChipGroup
          label="Date"
          scroll
          options={days.map((d) => ({ value: d, label: dayLabel(d) }))}
          selected={[date]}
          onToggle={setDate}
        />
        {error ? (
          <Text color="danger" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
        {saved ? <Text color="success">{saved}</Text> : null}
        <Button label="Save measurement" onPress={() => void save()} />
      </Card>

      {entries.error ? <ErrorState message={entries.error.message} /> : null}
      {points.length > 1 ? (
        <ChartCard
          title={BODY_METRIC_LABELS[metric]}
          subtitle={`In ${unit}`}
          kind="line"
          points={points}
        />
      ) : null}
      {list.length === 0 ? (
        <Text color="textSecondary">{`No ${BODY_METRIC_LABELS[metric].toLowerCase()} logged yet.`}</Text>
      ) : (
        <Card>
          {[...list]
            .reverse()
            .slice(0, shown)
            .map((m) => (
              <View key={m.id} style={styles.row}>
                <Text color="textSecondary" style={styles.flex}>
                  {formatDay(m.localDate, today)}
                </Text>
                <Text variant="heading">{show(m)}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${show(m)} on ${formatDay(m.localDate, today)}`}
                  onPress={() => setDeleting(m)}
                  style={styles.icon}
                >
                  <Trash2 size={20} color={colors.textSecondary} />
                </Pressable>
              </View>
            ))}
          {list.length > shown ? (
            <Button
              label="Show more"
              variant="secondary"
              onPress={() => setShown(shown + LIST_PAGE)}
            />
          ) : null}
        </Card>
      )}
      <ConfirmDialog
        visible={deleting !== null}
        title="Delete this measurement?"
        message="It will be removed from your charts and goals."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          const target = deleting;
          setDeleting(null);
          if (target) void deleteMeasurement(db, target.id);
        }}
        onCancel={() => setDeleting(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  icon: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
});
