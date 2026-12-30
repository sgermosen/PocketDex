import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  colours,
  ELEMENT_COLOURS,
  glide,
  Icon,
  KeeperMedallion,
  mix,
  SHADOW,
  SPACE,
  Tag,
  useCrowded,
  useText,
  useTheme,
  vinyl,
} from '../../ui/index.ts';
import { sceneOf, withName } from './settings.ts';

const COLOURS = [
  colours.honey,
  colours.leaf,
  colours.sky,
  colours.coral,
  colours.teal,
  colours.berry,
  ELEMENT_COLOURS.tune.main,
  colours.navy,
] as const;

export interface PictureProps {
  index: number;
  /** What an artist would draw here, for somebody who does not see it. */
  label: string;
  /** Somebody is looking at it: it comes up a little. */
  front: boolean;
  size: number;
}

/** The face gets this share of the patch, and on a small one what a name of two lines leaves. */
const FACE = 0.68;
const NAME = 46;

/** One of the eight pictures, on a round patch of felt: the thing itself, and at its edge what is special about it. */
export function Picture({ index, label, front, size }: PictureProps) {
  const t = useText();
  const { calm } = useTheme();
  const crowded = useCrowded();
  const { nickname, avatar } = useGame((g) => g.player.profile);
  const { main, beside } = sceneOf(index);
  const colour = COLOURS[index % COLOURS.length]!;
  const name = t.nickname(nickname);

  const up = useSharedValue(front ? 1 : 0);
  useEffect(() => {
    up.value = glide(front ? 1 : 0, calm, 'sway');
  }, [front, calm, up]);
  const rise = useAnimatedStyle(() => ({ transform: [{ scale: calm ? 1 : 0.82 + 0.18 * up.value }] }));

  return (
    <View style={{ width: size }} accessible accessibilityRole="image" accessibilityLabel={withName(label, name)}>
      <View
        style={[
          styles.patch,
          {
            borderRadius: size / 2,
            backgroundColor: mix(colour, colours.paperLight, 0.76),
            borderColor: mix(colour, colours.paper, 0.35),
          },
        ]}
      />
      <Animated.View style={[styles.middle, { minHeight: size }, rise]}>
        {main ? (
          <Icon name={main} size={size * 0.64} />
        ) : (
          <>
            <KeeperMedallion
              avatar={avatar}
              size={crowded ? size * 0.56 : Math.min(size * FACE, size - NAME)}
              label=""
            />
            <View style={[styles.name, { maxWidth: size }]} testID="name-badge">
              <Tag label={name} strong colour={colour} lines={2} />
            </View>
          </>
        )}
      </Animated.View>
      {beside.map((icon, i) => (
        <Beside key={icon} icon={icon} above={i > 0} size={size * 0.36} colour={colour} />
      ))}
    </View>
  );
}

function Beside({ icon, above, size, colour }: { icon: IconName; above: boolean; size: number; colour: string }) {
  const sign = icon.startsWith('sign-');
  const toy = vinyl(colour);
  return (
    <View
      style={[
        styles.beside,
        above ? styles.above : styles.below,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: sign ? toy.face : colours.paperLight,
          borderColor: sign ? toy.rim : mix(colour, colours.paper, 0.35),
        },
      ]}
    >
      <Icon name={icon} size={size * (sign ? 0.6 : 0.7)} color={toy.on} />
    </View>
  );
}

const styles = StyleSheet.create({
  patch: { ...StyleSheet.absoluteFill, borderWidth: 3, borderStyle: 'dashed' },
  // a name of three words in large letters makes the patch longer
  middle: { alignItems: 'center', justifyContent: 'center', paddingVertical: SPACE.tiny },
  // like a badge that is pinned to a jacket. It never gets wider than the patch: beside it are the flame and the loudspeaker
  name: { marginTop: -14 },
  beside: {
    position: 'absolute',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: SHADOW.low,
  },
  below: { right: -2, bottom: 0 },
  above: { left: -2, top: 0 },
});
