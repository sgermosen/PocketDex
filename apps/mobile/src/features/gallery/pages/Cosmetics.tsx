import { rawContent } from '@game/content';
import { COSMETIC_SLOTS } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { CosmeticPicture, SPACE, Words } from '../../../ui/index.ts';
import { Block } from './Block.tsx';

/** Everything to wear and to hold, drawer by drawer: can each of them be told apart? */
export function Cosmetics() {
  return COSMETIC_SLOTS.map((slot) => (
    <Block key={slot} title={slot}>
      <View style={styles.drawer}>
        {rawContent.cosmetics
          .filter((cosmetic) => cosmetic.slot === slot)
          .map((cosmetic) => (
            <View key={cosmetic.id} style={styles.one}>
              <CosmeticPicture cosmetic={cosmetic} size={72} />
              <Words kind="label" align="center" lines={3}>
                {cosmetic.name}
              </Words>
            </View>
          ))}
      </View>
    </Block>
  ));
}

const styles = StyleSheet.create({
  drawer: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.normal, justifyContent: 'center' },
  one: { width: 100, alignItems: 'center', gap: SPACE.tiny },
});
