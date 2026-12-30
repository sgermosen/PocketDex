import type { EmoteId } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { services } from '../../../services/index.ts';
import { useParty } from '../../../state/index.ts';
import { colours, Icon, SHADOW, useText, useTheme } from '../../../ui/index.ts';
import { tellListener } from '../use-ease.ts';

/** Long enough to look up from the ring and find it. */
const FLOATS_MS = 6_000;

export interface Sent {
  id: EmoteId;
  at: number;
}

/** The newest picture of everybody that still floats, by player. Hears each of them once. */
export function useEmotes(nameOf: (playerId: string) => string): Readonly<Record<string, Sent>> {
  const t = useText();
  const [floats, setFloats] = useState<Readonly<Record<string, Sent>>>({});
  const latest = useRef((_from: string, _id: EmoteId): void => {});
  latest.current = (from, id) => {
    services.audio.play(`emote-${id}`);
    tellListener(t('together.emote.from', { name: nameOf(from), words: t(`common.emote.${id}`) }));
  };
  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const deaf = useParty.subscribe(({ emotes }, before) => {
      if (emotes === before.emotes) return;
      const one = emotes.at(-1);
      if (!one) return;
      const { from, id, at } = one;
      latest.current(from, id);
      setFloats((now) => ({ ...now, [from]: { id, at } }));
      const timer = setTimeout(() => {
        timers.delete(timer);
        setFloats(({ [from]: last, ...others }) => (last && last.at !== at ? { ...others, [from]: last } : others));
      }, FLOATS_MS);
      timers.add(timer);
    });
    return () => {
      deaf();
      for (const timer of timers) clearTimeout(timer);
      setFloats({});
    };
  }, []);
  return floats;
}

/** One picture in a bubble that comes up from somebody and sways there. `up`: its tail points down to whoever has sent it. */
export function Bubble({
  sent,
  size = 60,
  up = true,
  style,
}: {
  sent: Sent | undefined;
  size?: number;
  up?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.place, { width: size, height: size }, style]} pointerEvents="none" aria-hidden>
      {sent ? <Floats key={sent.at} id={sent.id} size={size} up={up} /> : null}
    </View>
  );
}

function Floats({ id, size, up }: { id: EmoteId; size: number; up: boolean }) {
  const { calm } = useTheme();
  const sway = useSharedValue(0);
  useEffect(() => {
    if (!calm) sway.value = withRepeat(withTiming(1, { duration: 1_100, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [calm, sway]);
  const sways = useAnimatedStyle(() => ({
    transform: [{ translateY: (up ? -5 : 5) * sway.value }, { rotate: `${(sway.value - 0.5) * 5}deg` }],
  }));
  return (
    <Animated.View
      entering={calm ? FadeIn.duration(200) : ZoomIn.springify().damping(11).stiffness(260)}
      exiting={FadeOut.duration(400)}
      testID={`emote-${id}`}
    >
      <Animated.View style={sways}>
        <View style={[styles.tail, up ? { bottom: -4 } : { top: -4 }, { left: size / 2 - 8 }]} />
        <View style={[styles.bubble, { width: size, height: size, borderRadius: size * 0.42 }]}>
          <Icon name={`emote-${id}`} size={Math.round(size * 0.7)} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { zIndex: 6 },
  bubble: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.float,
  },
  tail: {
    position: 'absolute',
    width: 16,
    height: 16,
    transform: [{ rotate: '45deg' }],
    borderWidth: 2.5,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
  },
});
