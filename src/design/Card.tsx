import { View, type ViewProps } from 'react-native';

import { makeStyles } from './theme';
import { radii, spacing } from './tokens';

export type CardProps = ViewProps & {
  padded?: boolean;
  /**
   * `plain` (default) is a card on the page. `raised` sits inside another surface. `accent`
   * highlights the one thing to act on now (today's plan, the running session).
   */
  tone?: 'plain' | 'raised' | 'accent';
};

export function Card({ padded = true, tone = 'plain', style, ...rest }: CardProps) {
  const styles = useStyles();
  return <View style={[styles.card, styles[tone], padded && styles.padded, style]} {...rest} />;
}

const useStyles = makeStyles((c) => ({
  card: { borderWidth: 1, borderRadius: radii.lg },
  plain: { backgroundColor: c.surface, borderColor: c.border },
  raised: { backgroundColor: c.surfaceRaised, borderColor: c.surfaceRaised },
  accent: { backgroundColor: c.accentSoft, borderColor: c.accent },
  padded: { padding: spacing.lg },
}));
