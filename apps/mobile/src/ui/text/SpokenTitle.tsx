import { StyleSheet, View } from 'react-native';

/**
 * Where am I? A screen whose picture answers that needs no title for the eyes, but whoever only hears it does. Nobody sees this one.
 * Stands before everything else of the screen, because screen readers begin there.
 */
export function SpokenTitle({ children }: { children: string }) {
  return <View style={styles.point} accessible accessibilityRole="header" accessibilityLabel={children} />;
}

// without a size a screen reader walks past it
const styles = StyleSheet.create({ point: { position: 'absolute', top: 0, left: 0, width: 1, height: 1 } });
