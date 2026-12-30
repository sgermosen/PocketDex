import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePanGesture } from 'react-native-gesture-handler';
import { useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { playFx, TrailDust } from '../../fx/index.ts';
import { services } from '../../services/index.ts';
import { SPRING, useText } from '../../ui/index.ts';
import { FeltHeart, ROOM } from '../drawings/FeltHeart.tsx';
import type { Warmth, WarmthInput } from '../models/warm-heart.ts';
import { HEART } from '../numbers.ts';
import type { ToysProps } from '../Play.tsx';
import { useAmbient } from '../parts/ambient.ts';
import { Coach } from '../parts/Coach.tsx';
import { Glass } from '../parts/Glass.tsx';
import { Handle } from '../parts/Handle.tsx';
import type { Spot } from '../room.ts';

/** Nobody has to hit the heart exactly: this far from its middle a hand still warms it, times its width. */
const NEAR = 0.85;
/** Points of rubbing that are told to the rules at once. */
const HANDFUL = 16;
/** Seconds from one sound of wool to the next. */
const WOOL = 0.34;

/** A cold little heart. Rubbing warms it from below, and it wakes up. */
export function WarmHeart({ round, room }: ToysProps<Warmth, WarmthInput>) {
  const { store, big } = round;
  const t = useText();
  const { hands, scale, origin } = room;
  const size = Math.round(180 * scale);
  const at: Spot = hands.middle;

  const warmth = useSharedValue(0);
  const lean = useSharedValue<Spot>({ x: 0, y: 0 });
  const press = useSharedValue(0);
  const time = useAmbient();
  const finger = useSharedValue<Spot | null>(null);
  const last = useSharedValue<Spot>(at);
  const rubbed = useSharedValue(0);

  const wool = useRef(-WOOL);
  useEffect(() => {
    let shown = 0;
    return store.subscribe(({ game }, before) => {
      const share = game.warm / game.steps;
      if (Math.abs(share - shown) > 0.004 || (share === 1 && shown < 1)) {
        shown = share;
        warmth.value = withTiming(share, { duration: 200 });
      }
      const full = (warm: number): number => Math.floor((warm / game.steps) * HEART.parts + 1e-6);
      if (full(game.warm) > full(before.game.warm)) {
        services.haptics.play('soft');
        if (share < 1) playFx('hearts', { at: { x: origin.x + at.x, y: origin.y + at.y - size * 0.3 } });
      }
    });
  }, [store, warmth, origin, at, size]);

  const sound = (): void => {
    const { time: now, warm, steps } = store.getState().game;
    if (now - wool.current < WOOL) return;
    wool.current = now;
    services.audio.play('rub-warm', { rate: 0.9 + (warm / steps) * 0.3 });
  };
  const rub = (points: number): void => {
    round.touch({ rub: points });
    sound();
  };
  const pat = (): void => {
    services.audio.unlock();
    if (!big) return;
    round.touch({ pat: true });
    sound();
  };

  const top = room.top;
  /** The dust stays near the heart. One more canvas as large as the screen would be too much for a weak phone. */
  const dust = at.y - size * (NEAR + 0.15);
  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (event) => {
      'worklet';
      const spot = { x: event.x, y: event.y + top };
      last.value = spot;
      rubbed.value = 0;
      if (Math.hypot(spot.x - at.x, spot.y - at.y) > size * NEAR) return;
      press.value = withSpring(1, SPRING.press);
      scheduleOnRN(pat);
    },
    onUpdate: (event) => {
      'worklet';
      const spot = { x: event.x, y: event.y + top };
      const way = Math.hypot(spot.x - last.value.x, spot.y - last.value.y);
      last.value = spot;
      const near = Math.hypot(spot.x - at.x, spot.y - at.y) <= size * NEAR;
      finger.value = near ? { x: spot.x, y: spot.y - dust } : null;
      if (!near) return;
      const reach = size / 2;
      lean.value = withSpring(
        {
          x: Math.max(-1, Math.min(1, (spot.x - at.x) / reach)),
          y: Math.max(-1, Math.min(1, (spot.y - at.y) / reach)),
        },
        SPRING.pop,
      );
      rubbed.value += way;
      if (rubbed.value < HANDFUL) return;
      scheduleOnRN(rub, rubbed.value);
      rubbed.value = 0;
    },
    onFinalize: () => {
      'worklet';
      finger.value = null;
      press.value = withSpring(0, SPRING.pop);
      lean.value = withSpring({ x: 0, y: 0 }, SPRING.pop);
    },
  });

  const canvas = size * ROOM;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={{ position: 'absolute', left: at.x - canvas / 2, top: at.y - canvas / 2 }} pointerEvents="none">
        <FeltHeart size={size} warmth={warmth} lean={lean} press={press} time={time} />
      </View>
      <Handle
        at={at}
        size={size}
        label={t('games.warm-heart.heart')}
        onPress={() => {
          round.touch({ pat: true });
          sound();
        }}
      />
      <TrailDust at={finger} colour="#ffb45c" style={{ top: dust }} />
      <Coach
        round={round}
        room={room}
        gesture={big ? { kind: 'tap' } : { kind: 'rub', width: size * 0.56 }}
        at={{ x: at.x, y: at.y + size * 0.1 }}
        label={t('games.warm-heart.heart')}
      />
      <Glass room={room} gesture={pan} />
    </View>
  );
}
