import { StyleSheet, View } from 'react-native';
import { SPACE, Words } from '../../../ui/index.ts';

/** One group of the gallery. The names are for developers, so they are not translated. */
export const Block = ({ title, row = false, children }: { title: string; row?: boolean; children: React.ReactNode }) => (
  <View style={styles.block}>
    <Words kind="label" color="soft">
      {title}
    </Words>
    <View style={row ? styles.row : styles.column}>{children}</View>
  </View>
);

const styles = StyleSheet.create({
  block: { gap: SPACE.small },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.medium, alignItems: 'flex-end' },
  column: { gap: SPACE.medium },
});
