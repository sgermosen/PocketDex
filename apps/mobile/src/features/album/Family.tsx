import type { Species } from '@game/core';
import { Fragment } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import {
  colours,
  feel,
  Icon,
  Portrait,
  READING_WIDTH,
  SPACE,
  TOUCH,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { lookOf } from './book.ts';

const ARROW = 20;
const RING = 6;

/** Who grows into whom. Whoever was not met yet is a shape without a name: that surprise belongs to the child. */
export function Family({ species, onOpen }: { species: Species; onOpen: (id: string) => void }) {
  const t = useText();
  const { accent } = useTheme();
  const { width } = useWindowDimensions();
  const album = useGame((g) => g.player.album);
  const family = useGame((g) => g.content.lines.get(species.line));
  if (!family || family.length < 2) return null;
  // three of them, two arrows and the air of the page have to fit beside each other
  const room = Math.floor(
    (Math.min(width, READING_WIDTH) - 2 * SPACE.normal - (family.length - 1) * ARROW) / family.length,
  );
  const size = Math.min(family.length > 2 ? 72 : 88, room - 2 * RING);
  return (
    <View style={styles.box}>
      <Words kind="strong" align="center">
        {t('album.species.family')}
      </Words>
      <View style={styles.row}>
        {family.map((one, i) => {
          const look = lookOf({ album }, one.id);
          const here = one.id === species.id;
          return (
            <Fragment key={one.id}>
              {i ? <Icon name="sign-next" size={ARROW} color={colours.inkSoft} /> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={look === 'friend' ? one.name : t('album.species.somebody')}
                aria-selected={here}
                disabled={here}
                onPress={() => {
                  feel.page();
                  onOpen(one.id);
                }}
                style={({ pressed }) => [styles.one, pressed && styles.pressed]}
                testID={`family-${one.id}`}
              >
                <View
                  style={[styles.ring, { borderRadius: size, borderColor: here ? accent.face : 'transparent' }]}
                  aria-hidden
                >
                  <Portrait species={one} size={size} look={look} />
                </View>
                {look === 'friend' ? (
                  <Words
                    kind="number"
                    align="center"
                    lines={1}
                    maxFontSizeMultiplier={1.2}
                    style={[styles.name, { width: Math.min(room, size + SPACE.large) }]}
                    aria-hidden
                  >
                    {one.name}
                  </Words>
                ) : null}
              </Pressable>
            </Fragment>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: SPACE.small },
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  one: { alignItems: 'center', minWidth: TOUCH, minHeight: TOUCH },
  pressed: { transform: [{ scale: 0.94 }] },
  ring: { padding: RING / 2, borderWidth: RING / 2 },
  name: { fontSize: 15, lineHeight: 20 },
});
