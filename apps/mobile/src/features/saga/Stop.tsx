import type { Species } from '@game/core';
import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import type { Vinyl } from '../../ui/index.ts';
import {
  Card,
  CosmeticPicture,
  colours,
  feel,
  glide,
  Icon,
  inSentences,
  mix,
  SHADOW,
  SPACE,
  TOUCH,
  Toy,
  useText,
  useTheme,
  vinyl,
  Words,
} from '../../ui/index.ts';
import { Figure } from './Figure.tsx';
import { onlyOn } from './one-touch.ts';
import type { Stop } from './path.ts';
import { STEP } from './path.ts';

/** A stop, and the last one of a globe, where its guardian waits. */
const PATCH = { usual: 72, last: 100 } as const;
/** Below the face of a stop. */
const THICK = 5;
/** The light around the one that is on reaches so far. */
const GLOW = 34;
const STARS = [1, 2, 3] as const;

interface Placed {
  width: number;
  /** The middle of the first stop in the picture. */
  top: number;
}
const open = (stop: Stop): void => onlyOn('saga', () => nav.push('stage', { id: stop.stage.id }))();

/** What can be seen of a stop is said in one sentence. */
function useSpoken(stop: Stop, untold: boolean): string {
  const t = useText();
  const { state, stars, present, stage } = stop;
  return inSentences([
    stage.title,
    state === 'here' ? t('saga.stop.here') : state === 'near' ? t('saga.stop.near') : t('common.button.done'),
    stars ? t('common.count.stars', { count: stars }) : undefined,
    present ? t('saga.stop.present') : undefined,
    untold ? t('saga.stop.story') : undefined,
  ]);
}

export interface StopPatchProps extends Placed {
  stop: Stop;
  /** Stands on the last stop of a globe. */
  guardian: Species | undefined;
  untold: boolean;
  /** The page stands still: the one that is on may hop. */
  hops: boolean;
}

/** One stop: a patch of felt with the picture of what there is to do. */
export const StopPatch = memo(function StopPatch({ stop, guardian, untold, hops, width, top }: StopPatchProps) {
  const { accent, calm } = useTheme();
  const label = useSpoken(stop, untold);
  const { state, stars, present, stage, x, y } = stop;
  const met = useGame((g) => !!guardian && !!g.player.album[guardian.id]?.purified);
  const here = state === 'here';
  const size = guardian ? PATCH.last : PATCH.usual;

  const hop = useSharedValue(0);
  const hopped = useRef(false);
  useEffect(() => {
    if (!here || !hops || calm || hopped.current) return;
    hopped.current = true;
    hop.value = withDelay(260, withSequence(withTiming(1, { duration: 170 }), glide(0, calm, 'pop')));
  }, [here, hops, calm, hop]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: -20 * hop.value }] }));

  return (
    <View
      style={[styles.stop, { left: x * width - size / 2, top: top + y - size / 2, width: size }]}
      pointerEvents="box-none"
    >
      {here ? <View style={[styles.glow, { height: size + 2 * GLOW }]} pointerEvents="none" /> : null}
      <Animated.View style={move}>
        <Toy
          label={label}
          onPress={() => open(stop)}
          feeling="open"
          colour={here ? accent : state === 'done' ? feltOf(accent.face) : PAPER}
          round={size / 2}
          thick={THICK}
          style={{ width: size, height: size + THICK }}
          testID={`stop-${stage.id}`}
        >
          <View
            style={[
              styles.seam,
              {
                borderRadius: size / 2,
                borderColor: here ? accent.on : state === 'done' ? accent.face : colours.stitch,
              },
            ]}
          />
          {guardian ? (
            <Figure species={guardian} size={size * 0.84} look={met ? 'friend' : 'shape'} />
          ) : (
            <View style={state === 'near' && styles.later}>
              <Icon name={`stage-${stage.kind}`} size={here ? 50 : 46} />
            </View>
          )}
        </Toy>
        {guardian ? (
          <View style={[styles.badge, styles.kind]} pointerEvents="none">
            <Icon name="stage-guardian" size={26} />
          </View>
        ) : null}
        {untold ? (
          <View style={[styles.badge, styles.left]} pointerEvents="none">
            <Icon name="story" size={22} />
          </View>
        ) : null}
        {present ? (
          <View style={[styles.badge, styles.right]} pointerEvents="none">
            <Icon name="gift" size={24} />
          </View>
        ) : null}
        {here ? <Lantern /> : null}
      </Animated.View>
      {state === 'near' ? null : (
        <View style={styles.stars} pointerEvents="none" aria-hidden>
          {STARS.map((star) => (
            <View key={star} style={star === 2 && styles.middle}>
              <Icon name={stars >= star ? 'star-button' : 'star-empty'} size={guardian ? 26 : 22} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
});

/** Felt in the colour of the globe: the stop is done, and quieter than the one that is on. */
function feltOf(colour: string): Vinyl {
  const face = mix(colour, colours.paperLight, 0.72);
  return {
    ...vinyl(face),
    light: mix(face, '#ffffff', 0.6),
    shade: mix(face, colour, 0.14),
    lip: mix(colour, '#6b3f22', 0.35),
    rim: mix(colour, '#4a2a12', 0.3),
  };
}
const PAPER: Vinyl = {
  ...vinyl(colours.paperDeep),
  light: colours.paperLight,
  shade: '#efdcb6',
  lip: '#d3b680',
  rim: '#a98350',
};

/** Whatever lantern the keeper carries hangs at the stop where the family is. */
function Lantern() {
  const { calm } = useTheme();
  const lantern = useGame((g) => {
    const id = g.player.wardrobe.equipped.lantern;
    return id ? g.content.cosmeticById.get(id) : undefined;
  });
  const swing = useSharedValue(calm ? 0 : 1);
  useEffect(() => {
    swing.value = calm ? 0 : withDelay(520, glide(0, calm, 'sway'));
  }, [calm, swing]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value * 16}deg` }] }));
  return (
    <Animated.View style={[styles.lantern, style]} pointerEvents="none">
      {lantern ? <CosmeticPicture cosmetic={lantern} size={42} /> : <Icon name="light" size={40} />}
    </Animated.View>
  );
}

/** The name of a stop on the side that the way leaves free. The finished ones are quiet, the last one has its name below. */
export const Title = memo(function Title({ stop, last, width, top }: Placed & { stop: Stop; last: boolean }) {
  const { state, stage, x, y } = stop;
  if (state === 'done' && !last) return null;
  const here = state === 'here';
  const right = x < 0.5;
  const gap = PATCH.usual / 2 + (here ? SPACE.medium : SPACE.small);
  const free = (right ? width * (1 - x) : width * x) - gap - SPACE.medium;
  const box = last
    ? { left: SPACE.medium, right: SPACE.medium, top: top + y + (state === 'near' ? 62 : 82) }
    : {
        [right ? 'left' : 'right']: (right ? width * x : width * (1 - x)) + gap,
        // twice as high as the row: in a box that is too low a phone cuts the third line of a name in large letters
        top: top + y - ROW,
        height: 2 * ROW,
        width: free,
      };
  return (
    <View
      style={[styles.title, last ? styles.centred : right ? styles.toRight : styles.toLeft, box]}
      pointerEvents="box-none"
      testID={`title-${stage.id}`}
    >
      <Pressable
        accessible={false}
        onPress={() => {
          feel.open();
          open(stop);
        }}
        style={styles.inside}
        aria-hidden
      >
        <Card round={16} stitched={false} style={[styles.sign, here && styles.hereSign]}>
          <Words
            kind={here ? 'strong' : 'label'}
            color={here || last ? 'ink' : 'soft'}
            align={last ? 'center' : 'left'}
            maxFontSizeMultiplier={GROWS}
            {...(last ? { lines: 1 } : {})}
          >
            {stage.title}
          </Words>
        </Card>
      </Pressable>
    </View>
  );
});
/** Titles with three lines fit in here without touching the friends above and below. */
const ROW = STEP - 40;
/** More, and the names of two stops would touch. On the postcard they grow as far as every heading. */
const GROWS = 1.3;

/** A friend who lives in this globe stands beside the way, between two stops. */
export const Beside = memo(function Beside({
  species,
  stop,
  next,
  width,
  top,
}: Placed & { species: Species; stop: Stop; next: Stop }) {
  const middle = (stop.x + next.x) / 2;
  // where the way crosses over both sides are free
  const x = Math.abs(middle - 0.5) < 0.1 ? (stop.x < 0.5 ? 0.86 : 0.14) : middle < 0.5 ? 0.72 : 0.28;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={species.name}
      onPress={onlyOn('saga', () => {
        feel.open();
        nav.push('species', { id: species.id });
      })}
      style={({ pressed }) => [
        styles.friend,
        { left: x * width - FRIEND / 2, top: top + stop.y + STEP / 2 - FRIEND / 2 + 4 },
        pressed && styles.pressed,
      ]}
      testID={`friend-${species.id}`}
    >
      <View style={styles.shade} />
      <Figure species={species} size={FRIEND} />
    </Pressable>
  );
});
const FRIEND = TOUCH + 4;

const styles = StyleSheet.create({
  stop: { position: 'absolute', alignItems: 'center' },
  seam: {
    ...StyleSheet.absoluteFill,
    margin: 4,
    borderWidth: 2,
    borderStyle: 'dashed',
    opacity: 0.6,
  },
  later: { opacity: 0.62 },
  glow: {
    position: 'absolute',
    top: -GLOW,
    left: -GLOW,
    right: -GLOW,
    backgroundImage:
      'radial-gradient(circle, rgba(255,236,160,0.95) 0%, rgba(255,226,130,0.6) 48%, rgba(255,226,130,0) 70%)',
  },
  badge: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    borderWidth: 2,
    borderColor: colours.honey,
    boxShadow: SHADOW.low,
  },
  left: { top: -8, left: -12 },
  right: { top: -8, right: -12 },
  kind: { bottom: 0, right: -8 },
  lantern: { position: 'absolute', top: -14, right: -24, transformOrigin: 'top' },
  stars: { flexDirection: 'row', justifyContent: 'center', marginTop: -9, gap: 1 },
  middle: { top: 5 },
  title: { position: 'absolute', justifyContent: 'center' },
  toRight: { alignItems: 'flex-start' },
  toLeft: { alignItems: 'flex-end' },
  centred: { alignItems: 'center' },
  // a long name becomes smaller. In a browser it would stick out of the screen on both sides instead
  inside: { maxWidth: '100%' },
  sign: { paddingVertical: 6, paddingHorizontal: SPACE.medium },
  hereSign: { paddingVertical: SPACE.small },
  friend: { position: 'absolute', width: FRIEND, height: FRIEND },
  pressed: { transform: [{ scale: 0.92 }] },
  shade: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: -2,
    height: 11,
    borderRadius: 20,
    backgroundColor: 'rgba(60,32,14,0.24)',
  },
});
