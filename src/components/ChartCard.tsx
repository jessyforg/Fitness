import { useState } from 'react';
import { View } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';

import { Button, Card, makeStyles, typography, radii, spacing, useColors, Text } from '@/design';

export type ChartPoint = {
  /** Short axis label; empty to skip a crowded label. */
  label: string;
  /** Full name for the values list ("Mon 16 Nov"). */
  name: string;
  value: number;
  /** The value as the user reads it ("62.5 kg"). */
  valueText: string;
};

export type ChartCardProps = {
  title: string;
  subtitle?: string;
  kind: 'bar' | 'line';
  points: ChartPoint[];
  /** Axis tick text from a plotted value. */
  formatAxis?: (value: number) => string;
};

const HEIGHT = 160;
const BAR_WIDTH = 16;
const Y_AXIS_WIDTH = 44;

/**
 * One series in the accent colour, one y-axis, no legend (the title names it). "Show values"
 * lists every plotted number, so nothing depends on reading the chart.
 */
export function ChartCard({ title, subtitle, kind, points, formatAxis }: ChartCardProps) {
  const styles = useStyles();
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const [showValues, setShowValues] = useState(false);
  const last = points.at(-1);
  const summary = last
    ? `${title}: ${points.length} values, latest ${last.valueText} (${last.name})`
    : `${title}: no data`;

  const plotWidth = Math.max(0, width - Y_AXIS_WIDTH - spacing.md);
  // Bars: the initial spacing on the left is part of the width, so the last bar never clips.
  const step = points.length > 0 ? (plotWidth - spacing.xs) / points.length : plotWidth;
  const axis = {
    yAxisLabelWidth: Y_AXIS_WIDTH,
    yAxisTextStyle: styles.axisText,
    xAxisLabelTextStyle: styles.axisText,
    yAxisColor: colors.border,
    xAxisColor: colors.border,
    rulesColor: colors.border,
    rulesType: 'solid' as const,
    noOfSections: 4,
    height: HEIGHT,
    width: plotWidth,
    disableScroll: true,
    formatYLabel: formatAxis
      ? (label: string) => formatAxis(Number(label))
      : (label: string) => String(Math.round(Number(label))),
  };
  const data = points.map((p) => ({ value: p.value, label: p.label }));

  return (
    <Card style={styles.card}>
      <View>
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" color="textMuted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={summary}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={styles.plot}
      >
        {width > 0 && points.length > 0 ? (
          kind === 'bar' ? (
            <BarChart
              {...axis}
              data={data}
              barWidth={Math.min(BAR_WIDTH, Math.max(4, step * 0.6))}
              spacing={Math.max(2, step - Math.min(BAR_WIDTH, Math.max(4, step * 0.6)))}
              initialSpacing={spacing.xs}
              frontColor={colors.accent}
              barBorderTopLeftRadius={radii.sm / 2}
              barBorderTopRightRadius={radii.sm / 2}
              isAnimated={false}
              // The library schedules label and width timers on mount; no delay means they
              // finish at once (and never fire after a screen is gone).
              animationDuration={0}
            />
          ) : (
            <LineChart
              {...axis}
              data={data}
              color={colors.accent}
              thickness={2}
              dataPointsColor={colors.accent}
              dataPointsRadius={4}
              spacing={points.length > 1 ? (plotWidth - spacing.lg) / (points.length - 1) : 0}
              initialSpacing={spacing.sm}
              endSpacing={spacing.sm}
              animationDuration={0}
              animateTogether
              {...lineOffset(points)}
            />
          )
        ) : null}
      </View>
      {last ? (
        <Text color="textSecondary">{`Latest: ${last.valueText} · ${last.name}`}</Text>
      ) : null}
      <Button
        label={showValues ? 'Hide values' : 'Show values'}
        variant="ghost"
        accessibilityLabel={`${showValues ? 'Hide' : 'Show'} values: ${title}`}
        onPress={() => setShowValues(!showValues)}
      />
      {showValues
        ? [...points].reverse().map((p, i) => (
            <View key={`${p.name}-${i}`} style={styles.row}>
              <Text color="textSecondary" style={styles.flex}>
                {p.name}
              </Text>
              <Text>{p.valueText}</Text>
            </View>
          ))
        : null}
    </Card>
  );
}

/**
 * Lines of weights or paces start near their lowest value rather than at zero, so change is
 * visible; bars always start at zero.
 */
function lineOffset(points: ChartPoint[]) {
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min <= 0 || max === min) return {};
  const offset = Math.max(0, Math.floor(min - (max - min) * 0.25));
  return { yAxisOffset: offset, maxValue: max - offset + (max - min) * 0.1 };
}

const useStyles = makeStyles((c) => ({
  card: { gap: spacing.sm },
  plot: { minHeight: HEIGHT + spacing.xl, overflow: 'hidden' },
  axisText: { ...typography.caption, color: c.textMuted },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
}));
