/** A friend on a phone without the 3D picture: a sticker that hops for joy and shows a little of its trick. */
import type { Creature, Species } from '@game/core';
import type { ComponentRef, Ref } from 'react';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { glide, Portrait, useTheme } from '../../ui/index.ts';

export interface Move {
  /** Counts up: the same move twice is two moves. */
  times: number;
  what: 'hop' | 'trick';
}

/** On a tablet there is room for a big friend; a small phone makes it smaller by itself. */
export const usePaintedSize = (): number => (useWindowDimensions().width >= 700 ? 340 : 200);

export function PaintedFriend({
  creature,
  species,
  move,
  place,
}: {
  creature: Creature;
  species: Species;
  move: Move;
  /** Where its mouth is, for the treats. */
  place: Ref<ComponentRef<typeof View>>;
}) {
  const { calm } = useTheme();
  const size = usePaintedSize();
  const up = useSharedValue(0);
  const turned = useSharedValue(0);
  useEffect(() => {
    if (!move.times) return;
    if (calm) return;
    if (move.what === 'trick') {
      turned.value = 0;
      turned.value = withTiming(360, { duration: 800, easing: Easing.inOut(Easing.cubic) });
    }
    up.value = withRepeat(
      withSequence(withTiming(1, { duration: 150, easing: Easing.out(Easing.quad) }), glide(0, false, 'pop')),
      move.what === 'trick' ? 1 : 2,
    );
  }, [move, calm, up, turned]);
  const jump = useAnimatedStyle(() => ({
    transform: [
      { translateY: -26 * up.value },
      { rotate: `${turned.value}deg` },
      { scaleX: 1 - 0.05 * up.value },
      { scaleY: 1 + 0.06 * up.value },
    ],
  }));
  return (
    <View ref={place} collapsable={false}>
      <Animated.View style={[styles.friend, jump]}>
        <Portrait species={species} prismatic={creature.prismatic} nickname={creature.nickname} size={size} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ friend: { transformOrigin: '50% 60%' } });
