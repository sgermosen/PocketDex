import { Canvas, Circle, DashPathEffect, Group } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePanGesture } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useStore } from 'zustand';
import { services } from '../../services/index.ts';
import { useStageApi } from '../../stage/index.ts';
import { colours, Drawn, mix, useText, useTheme } from '../../ui/index.ts';
import { paw } from '../drawings/feet.ts';
import type { Taps } from '../models/tippy-tap.ts';
import { ringAt } from '../models/tippy-tap.ts';
import { TAPS } from '../numbers.ts';
import type { ToysProps } from '../Play.tsx';
import { useAmbient } from '../parts/ambient.ts';
import { Burst } from '../parts/Burst.tsx';
import { Coach } from '../parts/Coach.tsx';
import { Glass } from '../parts/Glass.tsx';
import { Lights } from '../parts/Lights.tsx';
import { Pad } from '../parts/Pad.tsx';
import type { Spot } from '../room.ts';

const MAT = '#93cf86';
/** The ring begins this many times as wide as the mat. */
const WIDE = 2.05;
/** Room below the mat, as a share of its width: the ring can be seen as a whole when it is almost there. */
const BELOW = 0.22;
const TOUCH = { great: 'light', good: 'soft', soft: 'tick' } as const;
const DOTS = Array.from({ length: TAPS.dots }, (_, i) => i);

/** Two feet that cannot keep still. A rope ring closes around them, or four dots count. When it fits, they hop. */
export function TippyTap({ round, clock, room, tint }: ToysProps<Taps, 'tap'>) {
  const { store, big } = round;
  const t = useText();
  const stage = useStageApi();
  const { calm } = useTheme();
  const { hands, scale } = room;
  const { gap, closes, steps, good } = store.getState().game;
  const hops = useStore(store, ({ game }) => game.hops);
  const matSize = Math.round(172 * scale);
  const pawSize = matSize * 0.42;
  const dotSize = Math.round(34 * Math.max(0.86, scale));
  const below = big ? 0 : Math.min(matSize * BELOW, hands.bottom - hands.top - matSize);
  const at: Spot = { x: hands.middle.x, y: hands.bottom - below - matSize / 2 };

  /** In calm motion the feet only lift a little. */
  const high = calm ? 0.25 : 1;
  const time = useAmbient();
  const lands = useSharedValue(0);
  const hop = useSharedValue(1);
  const strength = useSharedValue(1);
  const stars = useSharedValue(1);
  const glow = useSharedValue(0);
  const flat = useSharedValue(0);
  /** The ring that was met. It opens like a flower and is gone. */
  const met = useSharedValue(-1);
  const bloom = useSharedValue(1);

  useEffect(
    () =>
      store.subscribe(({ game }, before) => {
        const { last } = game;
        if (!last || last === before.game.last) return;
        services.audio.play(`tap-${last.grade}`);
        services.haptics.play(TOUCH[last.grade]);
        if (last.grade === 'soft') return;
        met.value = last.hop;
        bloom.value = 0;
        bloom.value = withTiming(1, { duration: 320 });
        strength.value = withTiming((last.grade === 'great' ? 1.5 : 1.15) * high, { duration: 60 });
        glow.value = 1;
        glow.value = withTiming(0, { duration: 700 });
        if (last.grade === 'great') {
          stars.value = 0;
          stars.value = withTiming(1, { duration: 620, easing: Easing.out(Easing.quad) });
        }
        stage.cue({ cue: 'mistPuff' });
      }),
    [store, stage, high, met, bloom, strength, glow, stars],
  );

  const tap = (): void => {
    services.audio.unlock();
    round.touch('tap');
  };
  const pan = usePanGesture({
    minDistance: 0,
    onBegin: () => {
      'worklet';
      scheduleOnRN(tap);
      // in the air it cannot hop again, the rules say the same
      if (clock.value < lands.value) return;
      lands.value = clock.value + TAPS.air;
      strength.value = 0.7 * high;
      hop.value = 0;
      hop.value = withTiming(1, { duration: TAPS.air * 1000, easing: Easing.linear });
    },
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View
        style={{
          position: 'absolute',
          left: at.x - matSize / 2,
          top: at.y - matSize / 2,
          width: matSize,
          height: matSize,
        }}
        accessible
        accessibilityRole="button"
        accessibilityLabel={t('games.tippy-tap.feet')}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={tap}
        pointerEvents="none"
      />
      <Pad at={at} size={matSize} colour={MAT} glow={glow} down={flat} />
      <Lights
        at={at}
        radius={matSize / 2 - 14 * scale}
        lit={hops.map((best) => best > 0)}
        size={Math.round(16 * scale)}
      />
      {big ? (
        <Dots round={round} at={at} radius={matSize / 2 + dotSize * 0.72} size={dotSize} />
      ) : (
        <Ring
          at={at}
          radius={matSize / 2}
          clock={clock}
          rhythm={{ gap, closes, steps, good }}
          met={met}
          bloom={bloom}
        />
      )}
      <Paw left at={at} size={pawSize} hop={hop} strength={strength} time={time} tint={tint} />
      <Paw at={at} size={pawSize} hop={hop} strength={strength} time={time} tint={tint} />
      <Burst at={at} reach={matSize * 0.86} run={stars} />
      <Coach round={round} room={room} gesture={{ kind: 'tap' }} at={at} label={t('games.tippy-tap.feet')} />
      <Glass room={room} gesture={pan} />
    </View>
  );
}

interface PawProps {
  left?: boolean;
  at: Spot;
  size: number;
  hop: SharedValue<number>;
  strength: SharedValue<number>;
  time: SharedValue<number>;
  tint: readonly [string, string];
}
function Paw({ left = false, at, size, hop, strength, time, tint }: PawProps) {
  const side = left ? -1 : 1;
  const drawing = useMemo(() => paw(tint[0], mix(tint[1], '#ffffff', 0.35)), [tint]);
  const high = useDerivedValue(() => 4 * hop.value * (1 - hop.value) * strength.value);
  const foot = useAnimatedStyle(() => {
    // it tips from one foot to the other all the time
    const tips = Math.max(0, Math.sin(time.value * 7 + (side > 0 ? Math.PI : 0))) * (1 - Math.min(1, high.value * 3));
    const lands = hop.value >= 1 ? 0 : Math.max(0, 1 - Math.min(hop.value, 1 - hop.value) * 7);
    return {
      transform: [
        { translateY: -high.value * size * 0.95 - tips * size * 0.1 },
        { rotate: `${side * (9 + high.value * 10) - tips * side * 5}deg` },
        { scaleX: 1 + high.value * 0.1 + lands * 0.12 },
        { scaleY: 1 + high.value * 0.1 - lands * 0.16 },
      ],
    };
  });
  const ground = useAnimatedStyle(() => ({
    opacity: 0.3 - Math.min(1, high.value) * 0.14,
    transform: [{ translateY: size * 0.22 }, { scaleX: 0.84 - high.value * 0.16 }, { scaleY: 0.6 - high.value * 0.14 }],
  }));
  const place = {
    left: at.x + side * size * 0.54 - size / 2,
    top: at.y - size * 0.36,
    width: size,
    height: size,
  };
  return (
    <>
      <Animated.View style={[styles.shadow, place, { borderRadius: size / 2 }, ground]} pointerEvents="none" />
      <Animated.View style={[styles.paw, place, foot]} pointerEvents="none">
        <Drawn drawing={drawing} size={size} />
      </Animated.View>
    </>
  );
}

interface RingProps {
  at: Spot;
  radius: number;
  clock: SharedValue<number>;
  rhythm: { gap: number; closes: number; steps: number; good: number };
  met: SharedValue<number>;
  bloom: SharedValue<number>;
}
/** A ring of rope closes in. Where it meets the edge of the mat it shines. */
function Ring({ at, radius, clock, rhythm: { gap, closes, steps, good }, met, bloom }: RingProps) {
  const side = radius * WIDE * 2 + 40;
  const ring = useDerivedValue(() => {
    const { hop, closed } = ringAt(clock.value, gap, closes, steps);
    if (closed < 0) return { r: 0, opacity: 0, near: 0 };
    if (hop === met.value) {
      const open = bloom.value;
      return { r: radius * (1 + open * 0.55), opacity: 1 - open, near: 1 };
    }
    const window = good / closes;
    const near = Math.max(0, 1 - Math.abs(closed - 1) / window);
    if (closed <= 1) return { r: radius * (WIDE - (WIDE - 1) * closed), opacity: Math.min(1, closed * 6), near };
    return {
      r: radius * (1 - (closed - 1) * 0.5),
      opacity: Math.max(0, 1 - Math.max(0, closed - 1 - window * 0.6) * 5),
      near,
    };
  });
  const r = useDerivedValue(() => ring.value.r);
  const opacity = useDerivedValue(() => ring.value.opacity);
  const shine = useDerivedValue(() => ring.value.near);
  const middle = side / 2;
  return (
    <View style={{ position: 'absolute', left: at.x - middle, top: at.y - middle }} pointerEvents="none" aria-hidden>
      <Canvas style={{ width: side, height: side }}>
        <Group opacity={opacity}>
          <Circle
            cx={middle}
            cy={middle}
            r={r}
            style="stroke"
            strokeWidth={30}
            color="rgba(255,226,140,0.6)"
            opacity={shine}
          />
          <Circle cx={middle} cy={middle} r={r} style="stroke" strokeWidth={14} color="#8a4f16" />
          <Circle cx={middle} cy={middle} r={r} style="stroke" strokeWidth={9} color={colours.honey} />
          <Circle cx={middle} cy={middle} r={r} style="stroke" strokeWidth={9} color="#fff6d8" opacity={shine} />
          <Circle cx={middle} cy={middle} r={r} style="stroke" strokeWidth={7} color="#d9810f" opacity={0.75}>
            <DashPathEffect intervals={[3, 9]} />
          </Circle>
        </Group>
      </Canvas>
    </View>
  );
}

/** One, two, three, and now. Nothing moves towards the child, and every dot can be heard. */
function Dots({
  round,
  at,
  radius,
  size,
}: {
  round: ToysProps<Taps, 'tap'>['round'];
  at: Spot;
  radius: number;
  size: number;
}) {
  const { store } = round;
  const filled = useStore(store, ({ game: { time, gap, closes, steps, good, hops } }) => {
    const { hop, closed } = ringAt(time, gap, closes, steps);
    // the fourth stays as long as a touch still fits
    if (closed < 0 || closed > 1 + good / closes || hops[hop]! > TAPS.soft) return 0;
    return Math.min(TAPS.dots, Math.floor(closed * TAPS.dots + 1e-6));
  });
  useEffect(() => {
    if (filled > 0)
      services.audio.play('ui-tap', { rate: filled === TAPS.dots ? 1.5 : 0.8 + filled * 0.1, volume: 0.7 });
  }, [filled]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      {DOTS.map((i) => {
        const last = i === TAPS.dots - 1;
        const own = last ? size * 1.24 : size;
        const angle = ((i * 34 - 51 - 90) * Math.PI) / 180;
        const on = i < filled;
        return (
          <View
            key={i}
            style={[
              styles.dot,
              {
                left: at.x + Math.cos(angle) * radius - own / 2,
                top: at.y + Math.sin(angle) * radius - own / 2,
                width: own,
                height: own,
                borderRadius: own / 2,
              },
              on ? (last ? styles.now : styles.on) : null,
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute', backgroundColor: '#23452a' },
  paw: { position: 'absolute' },
  dot: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: '#6b3d1c',
    backgroundColor: '#e9dfd3',
    boxShadow: 'inset 2px 2px 0px rgba(255,255,255,0.8), 1px 3px 6px rgba(74,42,18,0.3)',
  },
  on: { backgroundColor: '#ffa94a', borderColor: '#8a4510' },
  now: {
    backgroundColor: '#ffe27a',
    borderColor: '#a3590f',
    boxShadow: 'inset 2px 3px 0px rgba(255,255,255,0.95), 0px 0px 20px 9px rgba(255,206,96,0.95)',
  },
});
