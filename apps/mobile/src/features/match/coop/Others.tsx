import type { PartyMember } from '@game/core';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { glide, KeeperMedallion, SPACE, useText, useTheme } from '../../../ui/index.ts';
import type { Sent } from './Bubble.tsx';
import { Bubble } from './Bubble.tsx';

/** Everybody else at the table, small and at the edge. A face hops when its friends have cheered. Nobody is measured here. */
export function Others({
  people,
  size,
  hops,
  emotes,
}: {
  people: readonly PartyMember[];
  size: number;
  hops: Readonly<Record<string, number>>;
  emotes: Readonly<Record<string, Sent>>;
}) {
  const t = useText();
  return (
    <View style={styles.row} role="list" aria-label={t('together.play.others')} testID="coop-others">
      {people.map((one) => (
        <Animated.View
          key={one.playerId}
          entering={FadeIn.duration(200)}
          exiting={FadeOut.duration(400)}
          // three of them move together where a long word stands beside them
          style={people.length > 2 && size < 40 && styles.close}
        >
          <Face one={one} size={size} hops={hops[one.playerId] ?? 0} />
          <Bubble sent={emotes[one.playerId]} size={52} up={false} style={[styles.bubble, { top: size + 8 }]} />
        </Animated.View>
      ))}
    </View>
  );
}

function Face({ one, size, hops }: { one: PartyMember; size: number; hops: number }) {
  const t = useText();
  const { calm } = useTheme();
  const up = useSharedValue(0);
  const seen = useRef(hops);
  useEffect(() => {
    if (hops === seen.current) return;
    seen.current = hops;
    up.value = withSequence(withTiming(1, { duration: 130 }), glide(0, calm, 'pop'));
  }, [hops, calm, up]);
  const hop = useAnimatedStyle(() => ({
    transform: [{ translateY: calm ? 0 : -up.value * size * 0.24 }, { scale: 1 + up.value * 0.12 }],
  }));
  return (
    <Animated.View style={hop} role="listitem">
      <KeeperMedallion avatar={one.avatar} size={size} label={t.nickname(one.nickname)} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACE.tiny },
  close: { marginRight: -9 },
  bubble: { position: 'absolute', left: 0 },
});
