import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from './tokens';

/**
 * Buttons side by side, each given an equal share of the width. Labels shrink to fit
 * (see Button), so the buttons in a row are always the same size.
 */
export function ButtonRow({ children }: { children: ReactNode }) {
  // toArray drops null and false, so a button that is not shown leaves no empty cell.
  return (
    <View style={styles.row}>
      {Children.toArray(children).map((child, i) => (
        <View key={i} style={styles.cell} testID="button-row-cell">
          {child}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch' },
  cell: { flex: 1 },
});
