/** The meeting on a phone without the 3D picture: a sticker in painted Mist. It understands the same cues and takes the same time. */
import type { Species } from '@game/core';
import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { MistPuffs, MistVeil, mistAtTheEdge } from '../fx/index.ts';
import { useOverTheEdge } from '../stage/index.ts';
import { glide, Portrait, usePicture, useTheme } from '../ui/index.ts';
import { ACTING_S, poseOf } from './acting.ts';
import { Halo } from './Halo.tsx';
import type { Room } from './Middle.tsx';
import type { usePainted } from './use-painted.ts';

const SIZE = 200;
/** On a tablet a friend may be as big as the room around it. */
const WIDE = { from: 700, size: 300 };
/** One breath. It fits into ACTING_S without a rest. */
const BREATH_S = 3.75;
export interface PaintedProps {
  species: Species;
  prismatic: boolean;
  /** 0-1 */
  mist: number;
  moves: ReturnType<typeof usePainted>;
  /** It has what it needed: it sits still and only breathes, so that somebody can draw around it. */
  still?: boolean;
  /** What is free between the edges of the screen. null until it is known. */
  room: Room | null;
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
  const { jump, shiver, swell, spin, away, wave, asleep, friend, puffs, settled } = moves;
  const veil = friend ? 0 : mist * VEIL;
  useOverTheEdge(mistAtTheEdge(veil));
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
  const size = room ? Math.min(1, Math.max(0.3, (room.height - 12) / side)) : 0;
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
    const acting = much.value * (1 - asleep.value);
    const breath = calm ? 0 : 0.012 * Math.sin((clock.value * Math.PI * 2) / BREATH_S);
    return {
      opacity: seen.value * (1 - away.value),
      transform: [
        { translateX: away.value * width * 0.55 + shiver.value * 9 + act.x * side * acting },
        { translateY: middle.value - side / 2 + jump.value + (act.y * acting + 0.05 * asleep.value) * side },
        { rotate: `${spin.value * 360 + (away.value + asleep.value) * 14 + wave.value * 8 + act.turn * acting}deg` },
        { scaleX: fit.value * swell.value * (1 + (act.wide - 1) * acting - breath) },
        { scaleY: fit.value * swell.value * (1 + (act.high - 1) * acting + breath) },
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
      <MistVeil amount={veil} />
      {/* not with playFx: over the whole screen it would hide the toys of a game */}
      {puffs ? <MistPuffs at={{ x: width / 2, y: to }} onDone={settled} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  friend: { position: 'absolute', top: 0, alignSelf: 'center' },
  grey: { position: 'absolute', top: 0, left: 0 },
});
