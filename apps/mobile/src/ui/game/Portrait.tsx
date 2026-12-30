import type { Species } from '@game/core';
import { Image } from 'expo-image';
import { memo, useId, useMemo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs } from 'react-native-svg';
import { usePicture } from '../bridge.ts';
import type { CreatureLook } from '../icons/creature.ts';
import { creatureDrawing } from '../icons/creature.ts';
import type { Drawing } from '../icons/draw.ts';
import { drawingToSvg, Icon } from '../icons/Icon.tsx';
import { useText } from '../text/useText.ts';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import { colours } from '../theme/colours.ts';
import { SHADOW, SPACE } from '../theme/tokens.ts';

/** Any drawing at any size. Icons go through <Icon>, this is for drawings that are made from data. Decoration for screen readers. */
export const Drawn = memo(function Drawn({ drawing, size }: { drawing: Drawing; size: number }) {
  const scope = `d${useId().replace(/\W/g, '')}`;
  const { cuts, body } = useMemo(() => drawingToSvg(drawing, scope, colours.ink), [drawing, scope]);
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <Defs>{cuts}</Defs>
      {body}
    </Svg>
  );
});

export type PortraitSpecies = Pick<Species, 'id' | 'line' | 'name' | 'tint' | 'mood' | 'stage' | 'element' | 'rarity'>;
export interface PortraitProps {
  species: PortraitSpecies;
  size?: number;
  /** friend = met; misted = in the Mist, with its feeling; shape = not met yet, silver-blue shape with a question mark. */
  look?: CreatureLook;
  /** Shimmering colours. */
  prismatic?: boolean;
  /** Shows the small element badge. */
  element?: boolean;
  /** Shows the sewing button of its rarity. */
  rarity?: boolean;
  /** Written below the sticker. Shapes show "?". */
  named?: boolean;
  /** Own name given by the family. */
  nickname?: string | undefined;
  /** Without the white sticker edge, for example in a bubble. */
  bare?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Sticker of a Brumigo. Shows the rendered picture, or a drawn one until its pack is on the phone. */
export const Portrait = memo(function Portrait({
  species,
  size = 88,
  look = 'friend',
  prismatic = false,
  element = false,
  rarity = false,
  named = false,
  nickname,
  bare = false,
  style,
}: PortraitProps) {
  const t = useText();
  const source = usePicture(look === 'friend' ? species.id : `${species.id}.mist`);
  const drawing = useMemo(() => (source ? null : creatureDrawing(species, look)), [source, species, look]);
  const [main, accent] = species.tint;
  const met = look === 'friend';
  const name = met ? (nickname ?? species.name) : '?';
  const edge = bare ? 0 : Math.max(3, Math.round(size * 0.055));
  const inner = size - edge * 2;
  const small = Math.max(22, Math.round(size * 0.32));

  return (
    <View
      style={[styles.column, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={met ? name : t('album.species.who')}
    >
      <View
        style={[
          styles.sticker,
          { width: size, height: size, borderRadius: size / 2, padding: edge, boxShadow: bare ? 'none' : SHADOW.low },
          bare && styles.bare,
        ]}
      >
        <View
          style={[
            styles.ground,
            {
              width: inner,
              height: inner,
              borderRadius: inner / 2,
              backgroundColor: met ? mix(main, colours.paperLight, 0.68) : '#dfe8f4',
              backgroundImage: met
                ? `linear-gradient(160deg, ${mix(main, '#ffffff', 0.82)}, ${mix(main, colours.paperLight, 0.45)})`
                : 'linear-gradient(160deg, #f2f6fc, #c6d4e8)',
            },
          ]}
        >
          {source ? (
            <Image source={source} style={{ width: inner, height: inner }} contentFit="contain" transition={180} />
          ) : (
            <Drawn drawing={drawing!} size={Math.round(inner * 0.8)} />
          )}
          {prismatic && met ? (
            <View
              style={[
                styles.shimmer,
                {
                  backgroundImage: `linear-gradient(115deg, transparent 20%, ${mix(accent, '#ffffff', 0.5)}88 38%, transparent 50%, #ffffffaa 62%, transparent 76%)`,
                },
              ]}
            />
          ) : null}
        </View>
      </View>
      {element && met ? (
        <View style={[styles.corner, { left: -size * 0.03, top: size - small * 0.92 }]}>
          <Icon name={`badge-${species.element}`} size={small} />
        </View>
      ) : null}
      {rarity ? (
        <View style={[styles.corner, { left: size - small * 0.92, top: size - small * 0.92 }]}>
          <Icon name={`button-${species.rarity}`} size={small} />
        </View>
      ) : null}
      {prismatic && met ? (
        <View style={[styles.corner, { left: size - small * 0.9, top: -small * 0.1 }]}>
          <Icon name="spark" size={small} />
        </View>
      ) : null}
      {named ? (
        <Words kind="label" align="center" lines={/\s/.test(name) ? 2 : 1} style={{ maxWidth: size + SPACE.normal }}>
          {name}
        </Words>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  column: { alignItems: 'center', gap: SPACE.tiny },
  sticker: { backgroundColor: '#fffefb', alignItems: 'center', justifyContent: 'center' },
  bare: { backgroundColor: 'transparent' },
  ground: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  shimmer: { ...StyleSheet.absoluteFill },
  corner: { position: 'absolute' },
});
