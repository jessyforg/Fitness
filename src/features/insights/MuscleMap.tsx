import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Rect } from 'react-native-svg';

import { makeStyles, spacing, Text, useColors } from '@/design';
import { MUSCLE_LABELS, type Muscle } from '@/domain/catalog';
import { heatLevels, type HeatLevel } from '@/domain/heatmap';

import type { MuscleSets } from './analyticsRepository';

/**
 * Front and back figures drawn for FitTrack from simple shapes (no outside artwork). Each
 * region is shaded by how many sets its muscle got; the bars below the map carry the numbers.
 */

type Shape =
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; r: number };

/** A region drawn on the left side and mirrored to the right, or once in the middle. */
type Region = { muscle: Muscle; shape: Shape; mirror: boolean };

const e = (cx: number, cy: number, rx: number, ry: number): Shape => ({
  kind: 'ellipse',
  cx,
  cy,
  rx,
  ry,
});

const FRONT: Region[] = [
  { muscle: 'traps', shape: e(42, 30, 5, 3), mirror: true },
  { muscle: 'shoulders', shape: e(30, 38, 8, 7), mirror: true },
  { muscle: 'chest', shape: e(41, 44, 9, 7), mirror: true },
  { muscle: 'biceps', shape: e(25, 56, 5, 10), mirror: true },
  { muscle: 'forearms', shape: e(21, 79, 4.5, 12), mirror: true },
  { muscle: 'core', shape: { kind: 'rect', x: 44, y: 52, w: 12, h: 30, r: 4 }, mirror: false },
  { muscle: 'obliques', shape: e(37.5, 66, 4, 11), mirror: true },
  { muscle: 'hip_flexors', shape: e(42, 89, 5, 4), mirror: true },
  { muscle: 'quadriceps', shape: e(40, 117, 8, 22), mirror: true },
  { muscle: 'adductors', shape: e(47.5, 108, 2.5, 11), mirror: true },
  { muscle: 'calves', shape: e(40, 164, 5, 16), mirror: true },
];

const BACK: Region[] = [
  { muscle: 'traps', shape: e(50, 35, 12, 7), mirror: false },
  { muscle: 'shoulders', shape: e(30, 38, 8, 7), mirror: true },
  { muscle: 'upper_back', shape: e(42, 48, 8, 6), mirror: true },
  { muscle: 'lats', shape: e(38.5, 62, 6.5, 11), mirror: true },
  { muscle: 'triceps', shape: e(25, 56, 5, 10), mirror: true },
  { muscle: 'forearms', shape: e(21, 79, 4.5, 12), mirror: true },
  {
    muscle: 'lower_back',
    shape: { kind: 'rect', x: 44, y: 64, w: 12, h: 18, r: 4 },
    mirror: false,
  },
  { muscle: 'glutes', shape: e(43, 93, 8, 8), mirror: true },
  { muscle: 'hamstrings', shape: e(41, 123, 7.5, 20), mirror: true },
  { muscle: 'calves', shape: e(40, 165, 6, 15), mirror: true },
];

const OPACITY: Record<HeatLevel, number> = { 0: 0, 1: 0.3, 2: 0.55, 3: 0.8, 4: 1 };

function ShapeView({ shape, fill, opacity }: { shape: Shape; fill: string; opacity?: number }) {
  return shape.kind === 'ellipse' ? (
    <Ellipse
      cx={shape.cx}
      cy={shape.cy}
      rx={shape.rx}
      ry={shape.ry}
      fill={fill}
      fillOpacity={opacity}
    />
  ) : (
    <Rect
      x={shape.x}
      y={shape.y}
      width={shape.w}
      height={shape.h}
      rx={shape.r}
      fill={fill}
      fillOpacity={opacity}
    />
  );
}

function Figure({ regions, levels }: { regions: Region[]; levels: Map<Muscle, HeatLevel> }) {
  const c = useColors();
  const draw = (region: Region, key: string, mirrored: boolean) => {
    const level = levels.get(region.muscle) ?? 0;
    const body = (
      <G key={key}>
        <ShapeView shape={region.shape} fill={c.surfaceRaised} />
        {level > 0 ? (
          <ShapeView shape={region.shape} fill={c.plateBlue} opacity={OPACITY[level]} />
        ) : null}
      </G>
    );
    return mirrored ? (
      <G key={key} transform="translate(100 0) scale(-1 1)">
        {body}
      </G>
    ) : (
      body
    );
  };
  return (
    <Svg viewBox="0 0 100 186" width="100%" height="100%">
      <Circle cx={50} cy={14} r={10} fill={c.surfaceRaised} />
      <Rect x={45} y={23} width={10} height={6} rx={2} fill={c.surfaceRaised} />
      {[false, true].map((m) => (
        <G key={`hands-${m}`} transform={m ? 'translate(100 0) scale(-1 1)' : undefined}>
          <Ellipse cx={19} cy={96} rx={3.5} ry={4.5} fill={c.surfaceRaised} />
          <Ellipse cx={40} cy={182} rx={6} ry={3} fill={c.surfaceRaised} />
        </G>
      ))}
      {regions.flatMap((r, i) => {
        const left = draw(r, `${r.muscle}-${i}-l`, false);
        return r.mirror ? [left, draw(r, `${r.muscle}-${i}-r`, true)] : [left];
      })}
    </Svg>
  );
}

/** The map, with a spoken summary; numbers are in the bars that go with it. */
export function MuscleMap({ rows }: { rows: MuscleSets[] }) {
  const styles = useStyles();
  const levels = heatLevels(rows);
  const worked = rows.filter((r) => r.muscle !== 'full_body').map((r) => MUSCLE_LABELS[r.muscle]);
  return (
    <View
      style={styles.map}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Muscle map. Worked: ${worked.join(', ') || 'none'}.`}
      testID="muscle-map"
    >
      <View style={styles.figure}>
        <View style={styles.svg}>
          <Figure regions={FRONT} levels={levels} />
        </View>
        <Text variant="caption" color="textMuted" style={styles.caption}>
          Front
        </Text>
      </View>
      <View style={styles.figure}>
        <View style={styles.svg}>
          <Figure regions={BACK} levels={levels} />
        </View>
        <Text variant="caption" color="textMuted" style={styles.caption}>
          Back
        </Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  map: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
  figure: { width: 110, gap: spacing.xs },
  svg: { height: 205 },
  caption: { textAlign: 'center' },
}));
