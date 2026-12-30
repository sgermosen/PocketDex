import type { SpeciesId } from '@game/core';
import { Pressable, StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { feel, Portrait, SPACE, useText, Words } from '../../ui/index.ts';

const NARROW = 280;

/** Who can be met on any walk while the festival is on. Whoever was not met yet stays a shape. */
export function Guests({ ids, width, ink }: { ids: readonly SpeciesId[]; width: number; ink: string }) {
  const t = useText();
  const content = useGame((g) => g.content);
  const album = useGame((g) => g.player.album);
  const guests = ids.flatMap((id) => content.speciesById.get(id) ?? []);
  if (!guests.length) return null;
  return (
    <View style={styles.whole}>
      <Words kind="heading" align="center" color={ink}>
        {t('festival.guests')}
      </Words>
      <View style={styles.row}>
        {guests.map((species) => {
          const met = !!album[species.id]?.purified;
          return (
            <Pressable
              key={species.id}
              accessibilityRole="button"
              accessibilityLabel={met ? species.name : t('album.species.who')}
              onPress={() => {
                feel.open();
                nav.push('species', { id: species.id });
              }}
              testID={`guest-${species.id}`}
            >
              <View aria-hidden>
                <Portrait
                  species={species}
                  size={width < NARROW ? 78 : 88}
                  look={met ? 'friend' : 'shape'}
                  named={met}
                />
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  whole: { gap: SPACE.medium },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACE.medium },
});
