import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePanGesture } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useStore } from 'zustand';
import { playFx } from '../../fx/index.ts';
import { services } from '../../services/index.ts';
import { useStageApi } from '../../stage/index.ts';
import { Drawn, glide, useText, useTheme } from '../../ui/index.ts';
import { COLD, LAUGHING, TINTS } from '../drawings/soap.ts';
import { onLine } from '../hanging.ts';
import type { Bubble, BubbleInput, Bubbles } from '../models/tickle-bubbles.ts';
import type { ToysProps } from '../Play.tsx';
import { useAmbient } from '../parts/ambient.ts';
import { Burst } from '../parts/Burst.tsx';
import { Coach } from '../parts/Coach.tsx';
import { Cords } from '../parts/Cords.tsx';
import { Glass } from '../parts/Glass.tsx';
import { Bulbs } from '../parts/Lights.tsx';
import type { Spot } from '../room.ts';
import type { Sky } from '../sky.ts';
import { bubbleAt, sky, touchedBubble } from '../sky.ts';

/** So many can burst at the same time. */
const POPS = [0, 1, 2] as const;
/** The creature laughs so hard that it hops, but not every time. */
const HOPS = 3;
const colourOf = (id: number): string => TINTS[id % TINTS.length]!;

/** Bubbles that laugh and want to be popped. The square one has a cold and only sneezes. */
export function TickleBubbles({ round, clock, room }: ToysProps<Bubbles, BubbleInput>) {
  const { store } = round;
  const t = useText();
  const stage = useStageApi();
  const { steps, fixed } = store.getState().game;
  const place = useMemo(() => sky(steps, fixed, room), [steps, fixed, room]);
  const air = useStore(store, ({ game }) => game.air);
  const popped = useStore(store, ({ game }) => game.popped);
  const { origin, width } = room;

  const time = useAmbient();
  const runs = [useSharedValue(1), useSharedValue(1), useSharedValue(1)] as const;
  // all three are there from the beginning, so that the first one is not late
  const [pops, setPops] = useState(() => POPS.map((i) => ({ at: room.middle, colour: colourOf(i) })));
  const [sneezes, setSneezes] = useState<{ id: number; at: Spot } | null>(null);

  const laugh = (bubble: Bubble, at: Spot): void => {
    const count = store.getState().game.popped;
    const slot = count % POPS.length;
    // the more of them have laughed, the higher it sounds
    services.audio.play('bubble-pop', { rate: 0.92 + (count / steps) * 0.36 });
    services.haptics.play('light');
    setPops((before) => before.map((one, i) => (i === slot ? { at, colour: colourOf(bubble.id) } : one)));
    const run = runs[slot]!;
    run.value = 0;
    run.value = withTiming(1, { duration: 480, easing: Easing.out(Easing.quad) });
    if (count % HOPS === 0) stage.cue({ cue: 'mistPuff' });
  };
  const sneeze = ({ id }: Bubble, at: Spot): void => {
    services.audio.play('bubble-sneeze');
    services.haptics.play('soft');
    playFx('puffs', { at: { x: origin.x + at.x, y: origin.y + at.y } });
    setSneezes({ id, at });
  };
  const pop = (bubble: Bubble | null): void => {
    services.audio.unlock();
    if (!bubble) return;
    const at = bubbleAt(bubble, store.getState().game.time, place);
    round.touch({ pop: bubble.id });
    if (bubble.cold) sneeze(bubble, at);
    else laugh(bubble, at);
  };
  const poke = (x: number, y: number): void => {
    const { phase, game } = store.getState();
    if (phase === 'waits' || phase === 'plays') pop(touchedBubble(game.air, { x, y }, game.time, place));
  };
  const { top } = room;
  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (event) => {
      'worklet';
      scheduleOnRN(poke, event.x, event.y + top);
    },
  });

  const lights = useMemo(() => {
    const gap = Math.min((width - 8) / steps, place.bulb * 2);
    return Array.from({ length: steps }, (_, i) => onLine(place.line, width / 2 + (i - (steps - 1) / 2) * gap, width));
  }, [steps, width, place]);
  const first = air[0];
  // a glove cannot point at something that flies away
  const waits = useStore(store, ({ phase }) => fixed || phase === 'waits');
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Cords room={room} lines={[place.line]} />
        <Bulbs spots={lights} lit={lights.map((_, i) => i < popped)} size={place.bulb} />
        {air.map((bubble) => (
          <Floating key={bubble.id} bubble={bubble} place={place} clock={clock} time={time} />
        ))}
        {sneezes ? <Sneeze key={sneezes.id} at={sneezes.at} size={place.size} /> : null}
        {pops.map(({ at, colour }, i) => (
          <Burst key={i} at={at} reach={place.size * 0.95} run={runs[i]!} colour={colour} skin={place.size / 2} />
        ))}
      </View>
      {fixed ? (
        air.map((bubble) => (
          <Target
            key={bubble.id}
            at={bubbleAt(bubble, 0, place)}
            size={place.size}
            label={t(bubble.cold ? 'games.tickle-bubbles.sneezes' : 'games.tickle-bubbles.laughs')}
            onPop={() => pop(bubble)}
          />
        ))
      ) : (
        // nobody can point at something that flies without seeing it: one button pops the oldest one that laughs
        <Target
          at={room.middle}
          size={place.size}
          label={t('games.tickle-bubbles.laughs')}
          onPop={() => pop(store.getState().game.air.find((one) => !one.cold) ?? null)}
        />
      )}
      {first && waits ? (
        <Coach
          round={round}
          room={room}
          gesture={{ kind: 'tap' }}
          at={bubbleAt(first, 0, place)}
          label={t('games.tickle-bubbles.laughs')}
        />
      ) : null}
      <Glass room={room} gesture={pan} />
    </View>
  );
}

const Target = ({ at, size, label, onPop }: { at: Spot; size: number; label: string; onPop(): void }) => (
  <View
    style={{ position: 'absolute', left: at.x - size / 2, top: at.y - size / 2, width: size, height: size }}
    accessible
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityActions={[{ name: 'activate' }]}
    onAccessibilityAction={onPop}
    pointerEvents="none"
  />
);

interface FloatingProps {
  bubble: Bubble;
  place: Sky;
  clock: SharedValue<number>;
  time: SharedValue<number>;
}
/** One bubble in the air. It shakes with laughter, or shivers a little. */
const Floating = memo(function Floating({ bubble, place, clock, time }: FloatingProps) {
  const { calm } = useTheme();
  const { size } = place;
  const { id, cold, born, life } = bubble;
  // the first one is there already
  const here = useSharedValue(id === 0 ? 1 : 0);
  useEffect(() => {
    here.value = glide(1, calm, 'pop');
  }, [here, calm]);
  const style = useAnimatedStyle(() => {
    const at = bubbleAt(bubble, clock.value, place);
    const left = born + life - clock.value;
    const laughs = Math.sin(time.value * (cold ? 24 : 13) + id * 1.7);
    return {
      // it leaves without a sound
      opacity: Math.min(1, Math.max(0, left * 3.4)) * Math.min(1, here.value * 1.6),
      transform: [
        { translateX: at.x - size / 2 },
        { translateY: at.y - size / 2 + Math.sin(time.value * 1.9 + id) * 5 },
        { rotate: `${laughs * (cold ? 1.6 : 3.4)}deg` },
        { scale: here.value * (1 + laughs * (cold ? 0 : 0.018)) },
      ],
    };
  });
  return (
    <Animated.View style={[styles.bubble, style]} testID={cold ? 'bubble-with-a-cold' : 'bubble'}>
      <Drawn drawing={cold ? COLD : LAUGHING[id % LAUGHING.length]!} size={size} />
    </Animated.View>
  );
});

/** It takes a breath, shakes, and is gone in a small cloud. */
function Sneeze({ at, size }: { at: Spot; size: number }) {
  const { calm } = useTheme();
  const shown = useSharedValue(1);
  const large = useSharedValue(1);
  const turn = useSharedValue(0);
  useEffect(() => {
    shown.value = withDelay(calm ? 120 : 260, withTiming(0, { duration: 260 }));
    if (calm) return;
    large.value = withSequence(withTiming(1.16, { duration: 170 }), withTiming(0.7, { duration: 260 }));
    const shake = (to: number) => withTiming(to, { duration: 55 });
    turn.value = withDelay(120, withSequence(shake(-13), shake(12), shake(-10), shake(7), shake(0)));
  }, [calm, shown, large, turn]);
  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [
      { translateX: at.x - size / 2 },
      { translateY: at.y - size / 2 },
      { rotate: `${turn.value}deg` },
      { scale: large.value },
    ],
  }));
  return (
    <Animated.View style={[styles.bubble, style]}>
      <Drawn drawing={COLD} size={size} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ bubble: { position: 'absolute', left: 0, top: 0 } });
