import type { Vec2 } from '@game/core';
import { BALANCE } from '@game/core';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useGame } from '../../state/index.ts';
import { colours, Drawn, keeperDrawing, Portrait, SHADOW } from '../../ui/index.ts';
import { SIZE } from './flat.ts';
import type { Kind, OnHop, Place } from './place.ts';
import { keeperOf, useHop } from './place.ts';

/** "You are here": the own face on a white button, the friend beside it, and a drop that points where the phone looks. */
export function Keeper({ place, kind, onHop }: { place: Place; kind: Kind; onHop: OnHop }) {
  const { x, y, heading, left, top, scale, follows } = place;
  const avatar = useGame((state) => state.player?.profile.avatar);
  const buddy = useGame((state) => (state.player?.buddy ? state.player.creatures[state.player.buddy] : undefined));
  const species = useGame((state) => (buddy ? state.content.speciesById.get(buddy.speciesId) : undefined));
  const drawing = useMemo(() => (avatar ? keeperDrawing(avatar) : null), [avatar]);
  const hop = useHop('keeper', onHop);
  const buddyHop = useHop(buddy?.uid ?? 'nobody', onHop);

  const spot = useAnimatedStyle(() => ({
    transform: [
      { translateX: left.value + x.value * scale.value * (1 - follows) },
      { translateY: top.value - y.value * scale.value * (1 - follows) },
    ],
  }));
  const jump = useAnimatedStyle(() => ({ transform: [{ scale: hop.value }] }));
  const buddyJump = useAnimatedStyle(() => ({ transform: [{ scale: buddyHop.value }] }));
  const turned = useAnimatedStyle(() => ({ transform: [{ rotate: `${heading.value}deg` }] }));
  const reach = useAnimatedStyle(() => {
    const r = BALANCE.reach.interactM * scale.value;
    return { width: 2 * r, height: 2 * r, left: -r, top: -r, borderRadius: r };
  });
  const size = keeperOf(kind);
  if (!drawing) return null;
  return (
    <Animated.View style={[styles.spot, spot]} testID="flat-keeper">
      {kind === 'follow' ? (
        <>
          <Animated.View style={[styles.reach, reach]} />
          <Animated.View style={[styles.drop, turned]}>
            <Svg width={DROP} height={DROP}>
              <Path d={POINTER} fill={colours.honey} stroke="#ffffff" strokeWidth={3} strokeLinejoin="round" />
            </Svg>
          </Animated.View>
        </>
      ) : null}
      <Animated.View
        style={[
          styles.button,
          { left: -size / 2, top: -size / 2, width: size, height: size, borderRadius: size / 2 },
          jump,
        ]}
      >
        <View style={[styles.face, { width: size - 6, height: size - 6, borderRadius: size / 2 }]}>
          <Drawn drawing={drawing} size={size - 8} />
        </View>
      </Animated.View>
      {kind === 'follow' && buddy && species ? (
        <Animated.View style={[styles.buddy, buddyJump]}>
          <Portrait species={species} size={SIZE.small} prismatic={buddy.prismatic === true} />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
/** Middle of the friend, seen from the middle of the keeper. */
const BUDDY_AT = { x: -34, y: 25 } as const;
export const buddyAt = (keeper: Vec2, scale: number): Vec2 => ({
  x: keeper.x + BUDDY_AT.x / scale,
  y: keeper.y - BUDDY_AT.y / scale,
});

const DROP = 100;
const POINTER = 'M50 5C53 11 60 16 63 24H37C40 16 47 11 50 5Z';

const styles = StyleSheet.create({
  spot: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  reach: {
    position: 'absolute',
    backgroundColor: 'rgba(255,250,232,0.2)',
    borderWidth: 2.5,
    borderColor: 'rgba(255,250,232,0.75)',
    borderStyle: 'dashed',
  },
  drop: { position: 'absolute', left: -DROP / 2, top: -DROP / 2, width: DROP, height: DROP },
  button: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fffefb',
    boxShadow: SHADOW.toy,
  },
  face: { alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden', backgroundColor: '#ffe9c9' },
  buddy: {
    position: 'absolute',
    left: BUDDY_AT.x - SIZE.small / 2,
    top: BUDDY_AT.y - SIZE.small / 2,
    width: SIZE.small,
    height: SIZE.small,
  },
});
