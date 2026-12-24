import { StyleSheet, View } from 'react-native';
import { ICON_NAMES } from '../../../ui/icons/names.ts';
import { colours, Icon, Words } from '../../../ui/index.ts';

export const Icons = () => (
  <View style={styles.grid}>
    {ICON_NAMES.map((name) => (
      <View key={name} style={styles.cell}>
        <Icon name={name} size={48} color={colours.ink} />
        <Words kind="label" align="center" lines={2} style={styles.name}>
          {name}
        </Words>
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  cell: { width: 82, alignItems: 'center', gap: 2, paddingVertical: 4 },
  name: { fontSize: 11, lineHeight: 13 },
});
