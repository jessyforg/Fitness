import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useColors } from './theme';
import { typography, type ColorToken, type TextVariant } from './tokens';

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  color?: ColorToken;
};

export function Text({ variant = 'body', color = 'textPrimary', style, ...rest }: TextProps) {
  const colors = useColors();
  return <RNText style={[typography[variant], { color: colors[color] }, style]} {...rest} />;
}
