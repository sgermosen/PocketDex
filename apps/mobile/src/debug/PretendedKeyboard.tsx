/** Lies where the keyboard of a phone would lie, so that pictures from the browser show what can still be seen while somebody types. */
import { StyleSheet, View } from 'react-native';
import { useKeyboard } from '../ui/keyboard.ts';

const letters = (count: number): number[] => Array.from({ length: count }, () => 1);
/** Rows of keys, each with its width. */
const ROWS = [letters(10), letters(9), [1.5, ...letters(7), 1.5], [2, 5, 2]];

export function PretendedKeyboard() {
  const height = useKeyboard();
  if (height === 0) return null;
  return (
    <View style={[styles.keyboard, { height }]} aria-hidden testID="harness-keyboard">
      {ROWS.map((row) => (
        <View key={row.join()} style={styles.row}>
          {row.map((flex, at) => (
            <View key={at} style={[styles.key, { flex }]} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  keyboard: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 6, gap: 10, backgroundColor: '#d2d5db' },
  row: { flex: 1, flexDirection: 'row', gap: 6 },
  key: { borderRadius: 6, backgroundColor: '#ffffff', boxShadow: '0px 1px 1px rgba(0,0,0,0.3)' },
});
