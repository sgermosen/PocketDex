/** The meeting on a phone without the 3D picture: a sticker in painted Mist. It understands the same cues and takes the same time. */
import type { Species } from '@game/core';
import type { ComponentRef } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { StageCue } from '../../contracts/stage.ts';
import { MistVeil, playFx } from '../../fx/index.ts';
import { glide, Portrait, useTheme } from '../../ui/index.ts';

const SIZE = 200;
/** From the cue to the second in which the Mist bursts, as on the stage. */
const BURST_MS = 1_100;

/** Moves of the sticker. */
export function usePainted() {
  const { calm } = useTheme();
  const jump = useSharedValue(0);
  const shiver = useSharedValue(0);
  const swell = useSharedValue(1);
  const spin = useSharedValue(0);
  const away = useSharedValue(0);
  const [friend, setFriend] = useState(false);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  useEffect(
    () => () => {
      for (const timer of timers.current) clearTimeout(timer);
    },
    [],
  );

  const play = useCallback(
    (cue: StageCue): void => {
      const later = (ms: number, then: () => void) => void timers.current.push(setTimeout(then, ms));
      const hop = (height: number) => {
        if (calm) return;
        jump.value = withSequence(
          withTiming(-height, { duration: 190, easing: Easing.out(Easing.quad) }),
          withSpring(0, { damping: 9, stiffness: 260 }),
        );
      };
      if (cue.cue === 'charm') {
        if (cue.effect === 'soft') later(450, () => hop(46));
        else if (cue.effect === 'plain') later(450, () => hop(18));
        else {
          playFx('puffs');
          const step = { duration: calm ? 240 : 70 };
          shiver.value = withSequence(...[-1, 1, -1, 1, 0].map((to) => withTiming(to, step)));
        }
      } else if (cue.cue === 'trueColours') {
        swell.value = withSequence(
          withTiming(calm ? 1 : 0.86, { duration: BURST_MS - 120, easing: Easing.inOut(Easing.quad) }),
          withSpring(1, { damping: 8, stiffness: 170 }),
        );
        later(BURST_MS, () => {
          playFx('burst', { tints: cue.tint });
          setFriend(true);
          later(350, () => hop(56));
          later(1_100, () => playFx('hearts'));
        });
      } else if (cue.cue === 'trick') {
        hop(64);
        if (!calm)
          spin.value = withSequence(withDelay(60, withTiming(1, { duration: 620 })), withTiming(0, { duration: 0 }));
      } else if (cue.cue === 'hearts') {
        playFx('hearts');
        hop(30);
      } else if (cue.cue === 'leave')
        away.value = withTiming(1, { duration: calm ? 900 : 1_700, easing: Easing.in(Easing.quad) });
    },
    [calm, jump, shiver, swell, spin, away],
  );
  return { play, friend, jump, shiver, swell, spin, away };
}

export interface PaintedProps {
  species: Species;
  prismatic: boolean;
  /** 0-1 */
  mist: number;
  moves: ReturnType<typeof usePainted>;
  /** Middle and height of what is free between the edges of the screen. null until it is known. */
  room: { middle: number; height: number } | null;
}

/** Lies behind the screen, so that the Mist fills the whole picture and no button lies in it. */
export function Painted({ species, prismatic, mist, moves, room }: PaintedProps) {
  const { calm } = useTheme();
  const { width } = useWindowDimensions();
  const { jump, shiver, swell, spin, away, friend } = moves;
  const middle = useSharedValue(0);
  const fit = useSharedValue(0);
  const known = useRef(false);
  const to = room?.middle ?? 0;
  const size = room ? Math.min(1, Math.max(0.4, (room.height - 12) / SIZE)) : 0;
  useEffect(() => {
    if (!size) return;
    // the first place is simply there, afterwards it glides as the camera would
    middle.value = known.current ? glide(to, calm, 'settle') : to;
    fit.value = known.current ? glide(size, calm, 'settle') : size;
    known.current = true;
  }, [to, size, calm, middle, fit]);
  const place = useAnimatedStyle(() => ({
    opacity: fit.value === 0 ? 0 : 1 - away.value,
    transform: [
      { translateX: away.value * width * 0.55 + shiver.value * 9 },
      { translateY: middle.value - SIZE / 2 + jump.value },
      { rotate: `${spin.value * 360 + away.value * 14}deg` },
      { scale: fit.value * swell.value },
    ],
  }));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="encounter-painted">
      <Animated.View style={[styles.friend, place]}>
        <Portrait species={species} size={SIZE} look={friend ? 'friend' : 'misted'} prismatic={prismatic} />
      </Animated.View>
      <MistVeil amount={friend ? 0 : 0.2 + 0.5 * mist} />
    </View>
  );
}

/** Reports where the free middle of the screen lies. */
export function Middle({ onRoom }: { onRoom(room: { middle: number; height: number }): void }) {
  const place = useRef<ComponentRef<typeof View>>(null);
  const measure = (): void =>
    place.current?.measureInWindow((_x, y, _width, height) => {
      if (height > 0) onRoom({ middle: y + height / 2, height });
    });
  return (
    <View ref={place} style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={measure} collapsable={false} />
  );
}

const styles = StyleSheet.create({
  friend: { position: 'absolute', top: 0, alignSelf: 'center', width: SIZE, height: SIZE },
});
