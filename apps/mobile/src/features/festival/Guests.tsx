import type { Species, SpeciesId } from '@game/core';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import type { Drawing } from '../../ui/icons/draw.ts';
import { feel, inSentences, SPACE, useText, Words } from '../../ui/index.ts';
import { Figure } from './Figure.tsx';
import { Inked } from './Inked.tsx';
import { medalOf } from './prints/medal.ts';
import type { Inks } from './prints/print.ts';
import { useStanding } from './use-standing.ts';

const SIZE = { most: 128, least: 72 } as const;
const GAP = SPACE.small;

/** Who can be met on any walk while the festival is on. Whoever was not met yet is a shadow. */
export function Guests({ ids, width, inks }: { ids: readonly SpeciesId[]; width: number; inks: Inks }) {
  const t = useText();
  const content = useGame((g) => g.content);
  const album = useGame((g) => g.player.album);
  const medal = useMemo(() => medalOf(inks), [inks]);
  const guests = ids.flatMap((id) => content.speciesById.get(id) ?? []);
  if (!guests.length) return null;
  // all of them side by side, as far as they stay large enough to be recognised
  const fits = Math.floor((width - GAP * (guests.length - 1)) / guests.length);
  const size = Math.max(SIZE.least, Math.min(SIZE.most, fits));
  return (
    <View style={styles.whole}>
      <Words kind="heading" align="center" color={inks.key}>
        {t('festival.guests')}
      </Words>
      <View style={styles.row}>
        {guests.map((species, i) => (
          <Guest
            key={species.id}
            species={species}
            met={!!album[species.id]?.purified}
            size={size}
            place={{ have: i + 1, need: guests.length }}
            medal={medal}
            ink={inks.key}
          />
        ))}
      </View>
    </View>
  );
}

interface GuestProps {
  species: Species;
  met: boolean;
  size: number;
  /** The second of three. */
  place: { have: number; need: number };
  medal: Drawing;
  ink: string;
}
function Guest({ species, met, size, place, medal, ink }: GuestProps) {
  const t = useText();
  const stands = useStanding({ glad: met, after: place.have / place.need });
  const { id, name } = species;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={met ? name : inSentences([t('album.species.who'), t('common.progress', place)])}
      onPress={() => {
        feel.open();
        nav.push('species', { id });
      }}
      style={[styles.guest, { width: size }]}
      testID={`guest-${id}`}
    >
      <View style={[styles.medal, { width: size, height: size }]} aria-hidden>
        <View style={StyleSheet.absoluteFill}>
          <Inked drawing={medal} view={[0, 0, 100, 100]} width={size} height={size} />
        </View>
        <Animated.View style={stands}>
          <Figure species={species} size={size * 0.8} met={met} ink={ink} />
        </Animated.View>
      </View>
      {met ? (
        // the browser stops a single line at the edge of its box, a phone lets it use the gap
        <Words
          kind="label"
          align="center"
          color={ink}
          lines={/\s/.test(name) ? 2 : 1}
          style={{ width: size + GAP, maxWidth: size + GAP }}
        >
          {name}
        </Words>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  whole: { gap: SPACE.medium },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: GAP, rowGap: SPACE.medium },
  guest: { alignItems: 'center', gap: SPACE.tiny },
  medal: { alignItems: 'center', justifyContent: 'center' },
});
