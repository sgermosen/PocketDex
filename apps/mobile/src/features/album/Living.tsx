import type { Species } from '@game/core';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { feel, Portrait, SPACE, TOUCH, useText, Words } from '../../ui/index.ts';

/** More of them live in the garden: this page only has a few doors. */
const DOORS = 6;

/** The friends of this kind who live with the family. A touch visits them. */
export function Living({ species }: { species: Species }) {
  const t = useText();
  const creatures = useGame((g) => g.player.creatures);
  const own = useMemo(
    () =>
      Object.values(creatures)
        .filter((one) => one.speciesId === species.id)
        .sort((a, b) => b.level - a.level || a.metAt - b.metAt)
        .slice(0, DOORS),
    [creatures, species.id],
  );
  if (!own.length || !nav.has('creature')) return null;
  return (
    <View style={styles.box}>
      <Words kind="strong" align="center">
        {t('album.species.own')}
      </Words>
      <View style={styles.row}>
        {own.map((one) => {
          const name = one.nickname ?? species.name;
          const level = t('common.word.level', { level: one.level });
          return (
            <Pressable
              key={one.uid}
              accessibilityRole="button"
              accessibilityLabel={`${name}, ${level}`}
              onPress={() => {
                feel.open();
                nav.push('creature', { uid: one.uid });
              }}
              style={({ pressed }) => [styles.one, pressed && styles.pressed]}
              testID={`own-${one.uid}`}
            >
              <View aria-hidden>
                <Portrait species={species} size={64} prismatic={one.prismatic} />
              </View>
              {one.nickname ? (
                <Words kind="label" align="center" lines={1} style={styles.name} aria-hidden>
                  {one.nickname}
                </Words>
              ) : null}
              <Words kind="label" color="soft" align="center" lines={1} aria-hidden>
                {level}
              </Words>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: SPACE.small },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACE.medium },
  one: { alignItems: 'center', minWidth: TOUCH, minHeight: TOUCH, gap: 2 },
  pressed: { transform: [{ scale: 0.95 }] },
  name: { maxWidth: 84 },
});
