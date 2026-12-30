/** The meeting on a phone without the 3D picture: a sticker in painted Mist. It understands the same cues and takes the same time. */
import type { Species } from '@game/core';
import type { ComponentRef } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { StageCue } from '../contracts/stage.ts';
import { MistVeil, playFx } from '../fx/index.ts';
import { useArrived } from '../nav/index.ts';
import { glide, Portrait, usePicture, useTheme } from '../ui/index.ts';
import { ACTING_S, poseOf } from './acting.ts';
import { Halo } from './Halo.tsx';

const SIZE = 200;
/** On a tablet a friend may be as big as the room around it. */
const WIDE = { from: 700, size: 300 };
/** One breath. It fits into ACTING_S without a rest. */
const BREATH_S = 3.75;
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
      } else if (cue.cue === 'mistPuff') {
        playFx('puffs');
        hop(22);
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
  /** It has what it needed: it sits still and only breathes, so that somebody can draw around it. */
  still?: boolean;
  /** Middle and height of what is free between the edges of the screen. null until it is known. */
  room: { middle: number; height: number } | null;
}

/** How much a face shines through the grey sticker, for what the eye sees of the Mist. The colours never come out before their time. */
const coverOf = (mist: number): number => 0.36 + 0.56 * mist;
/** The painted Mist is thicker than the one around a body on the stage. */
const VEIL = 0.62;

/** Lies behind the screen, so that the Mist fills the whole picture and no button lies in it. */
export function Painted({ species, prismatic, mist, moves, still = false, room }: PaintedProps) {
  const { calm } = useTheme();
  const { width } = useWindowDimensions();
  const side = width < WIDE.from ? SIZE : WIDE.size;
  const { mood } = species;
  const { jump, shiver, swell, spin, away, friend } = moves;
  // without its pictures there are only drawings, and two drawn faces do not fit on each other
  const bright = usePicture(species.id);
  const dim = usePicture(`${species.id}.mist`);
  const face = bright !== null && dim !== null;
  const middle = useSharedValue(0);
  const fit = useSharedValue(0);
  const seen = useSharedValue(0);
  const clock = useSharedValue(0);
  const cover = useSharedValue(1);
  // calm motion keeps the pose and loses the haste; a friend has nothing to act any more
  const acts = friend || still ? 0 : calm ? 0.4 : 1;
  const much = useSharedValue(acts);
  const known = useRef(false);
  const to = room?.middle ?? 0;
  const size = room ? Math.min(1, Math.max(0.4, (room.height - 12) / side)) : 0;
  useEffect(() => {
    if (!size) return;
    // at first somebody appears there, afterwards it glides as the camera would
    middle.value = known.current ? glide(to, calm, 'settle') : to;
    fit.value = known.current ? glide(size, calm, 'settle') : size;
    seen.value = withTiming(1, { duration: 500 });
    known.current = true;
  }, [to, size, calm, middle, fit, seen]);
  useEffect(() => {
    clock.value = 0;
    clock.value = withRepeat(withTiming(ACTING_S, { duration: ACTING_S * 1_000, easing: Easing.linear }), -1);
    return () => cancelAnimation(clock);
  }, [clock]);
  useEffect(() => {
    much.value = withTiming(acts, { duration: 600 });
  }, [acts, much]);
  useEffect(() => {
    cover.value = withTiming(friend ? 0 : coverOf(mist), { duration: friend ? 420 : 900 });
  }, [friend, mist, cover]);

  const place = useAnimatedStyle(() => {
    const act = poseOf(mood, clock.value);
    const breath = calm ? 0 : 0.012 * Math.sin((clock.value * Math.PI * 2) / BREATH_S);
    return {
      opacity: seen.value * (1 - away.value),
      transform: [
        { translateX: away.value * width * 0.55 + shiver.value * 9 + act.x * side * much.value },
        { translateY: middle.value - side / 2 + jump.value + act.y * side * much.value },
        { rotate: `${spin.value * 360 + away.value * 14 + act.turn * much.value}deg` },
        { scaleX: fit.value * swell.value * (1 + (act.wide - 1) * much.value - breath) },
        { scaleY: fit.value * swell.value * (1 + (act.high - 1) * much.value + breath) },
      ],
    };
  });
  const grey = useAnimatedStyle(() => ({ opacity: cover.value }));
  const behind = useAnimatedStyle(() => ({
    transform: [{ translateY: middle.value - side / 2 }, { scale: fit.value }],
  }));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden testID="painted-friend">
      {friend ? (
        <Animated.View style={[styles.friend, { width: side, height: side }, behind]}>
          <Halo tint={species.tint} size={side} />
        </Animated.View>
      ) : null}
      <Animated.View style={[styles.friend, { width: side, height: side }, place]}>
        {face || friend ? <Portrait species={species} size={side} prismatic={prismatic && friend} /> : null}
        <Animated.View style={[styles.grey, face || friend ? grey : null]}>
          <Portrait species={species} size={side} look="misted" />
        </Animated.View>
      </Animated.View>
      <MistVeil amount={friend ? 0 : mist * VEIL} />
    </View>
  );
}

/** Reports where the free middle of the screen lies, as soon as the screen itself stands still. */
export function Middle({ onRoom }: { onRoom(room: { middle: number; height: number }): void }) {
  const arrived = useArrived();
  const place = useRef<ComponentRef<typeof View>>(null);
  const latest = useRef(onRoom);
  latest.current = onRoom;
  const measure = useCallback((): void => {
    if (!arrived) return;
    place.current?.measureInWindow((_x, y, _width, height) => {
      if (height > 0) latest.current({ middle: y + height / 2, height });
    });
  }, [arrived]);
  // once when it has arrived, afterwards whenever the room gets bigger or smaller
  useEffect(measure, [measure]);
  return (
    <View
      ref={place}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={measure}
      collapsable={false}
      aria-hidden
    />
  );
}

const styles = StyleSheet.create({
  friend: { position: 'absolute', top: 0, alignSelf: 'center' },
  grey: { position: 'absolute', top: 0, left: 0 },
});
