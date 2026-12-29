import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePanGesture } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { useStore } from 'zustand';
import { services } from '../../services/index.ts';
import { Drawn, glide, SPRING, useText, useTheme } from '../../ui/index.ts';
import { DARK_LANTERNS, LANTERNS, LIT_LANTERNS } from '../drawings/lanterns.ts';
import type { Row, RowInput } from '../models/row.ts';
import { hint, shown } from '../models/row.ts';
import type { ToysProps } from '../Play.tsx';
import { Again } from '../parts/Again.tsx';
import { useAmbient } from '../parts/ambient.ts';
import { Burst } from '../parts/Burst.tsx';
import { Coach } from '../parts/Coach.tsx';
import { Glass } from '../parts/Glass.tsx';
import { Lights } from '../parts/Lights.tsx';
import { useRowEvents } from '../parts/row-events.ts';
import type { Room, Spot } from '../room.ts';
import { hang } from '../strings.ts';

/** Middle of the paper, as a share of the drawing. */
const HEART = 0.54;
/** Eight rising bells. The first lantern has the lowest one, so ears can remember the row as well. */
const bell = (choice: number): { step: number } => ({ step: choice });

/** Lanterns in the dark. They light up one after the other, then a child lights them in the same order, and the night gets friendly. */
export function NightLights({ round, room }: ToysProps<Row, RowInput>) {
  const { store } = round;
  const t = useText();
  const { leftHanded } = useTheme();
  const { choices, order } = store.getState().game;
  const { size, lines, hooks, again } = useMemo(() => hang(choices, room, leftHanded), [choices, room, leftHanded]);
  const showing = useStore(store, ({ game }) => game.showing !== null);
  const at = useStore(store, ({ game }) => game.at);
  const newest = useStore(store, ({ game }) => (game.last?.right ? game.last.choice : 0));

  const time = useAmbient();
  /** The finger, before the rules have answered. */
  const touched = useSharedValue({ choice: -1, count: 0 });
  const stars = useSharedValue(1);

  useRowEvents(round, {
    shows: (choice) => services.audio.play('lantern-lit', bell(choice)),
    right: (choice) => {
      services.audio.play('lantern-lit', bell(choice));
      services.haptics.play('soft');
      stars.value = 0;
      stars.value = withTiming(1, { duration: 640, easing: Easing.out(Easing.quad) });
    },
    wrong: () => {
      services.audio.play('lantern-wrong');
      services.haptics.play('tick');
    },
  });

  const choose = (choice: number): void => {
    services.audio.unlock();
    round.touch({ choose: choice });
  };
  const { top } = room;
  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (event) => {
      'worklet';
      let choice = -1;
      let least = size * 0.8;
      for (let i = 0; i < hooks.length; i++) {
        const far = Math.hypot(event.x - hooks[i]!.x, event.y + top - hooks[i]!.y - size * HEART);
        if (far >= least) continue;
        least = far;
        choice = i;
      }
      if (choice < 0) return;
      touched.value = { choice, count: touched.value.count + 1 };
      scheduleOnRN(choose, choice);
    },
  });

  const heartOf = (choice: number): Spot => ({ x: hooks[choice]!.x, y: hooks[choice]!.y + size * HEART });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Night share={at / order.length} />
      <View style={styles.lanterns} pointerEvents="none">
        <Cords room={room} lines={lines} />
        {hooks.map((hook, i) => (
          <Hung key={i} index={i} hook={hook} size={size} round={round} touched={touched} time={time} />
        ))}
      </View>
      {hooks.map((hook, i) => (
        <View
          key={i}
          style={{ position: 'absolute', left: hook.x - size / 2, top: hook.y, width: size, height: size }}
          accessible
          accessibilityRole="button"
          accessibilityLabel={t(`games.night-lights.lantern.${LANTERNS[i]!}`)}
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={() => choose(i)}
          pointerEvents="none"
        />
      ))}
      <Burst at={heartOf(newest)} reach={size * 0.95} run={stars} />
      {/* some lanterns are lit twice: then they cannot tell how much is left */}
      {order.length > choices ? <Lights at={again} radius={46} lit={order.map((_, i) => i < at)} size={15} /> : null}
      <Glass room={room} gesture={pan} />
      <Again at={again} showing={showing} onPress={() => round.touch({ again: true })} />
      {showing ? null : (
        <Coach
          round={round}
          gesture={{ kind: 'tap' }}
          at={heartOf(order[0]!)}
          label={t(`games.night-lights.lantern.${LANTERNS[order[0]!]!}`)}
          size={80}
        />
      )}
    </View>
  );
}

/** A dark blue night. Every lantern takes some of it away. */
function Night({ share }: { share: number }) {
  const dark = useSharedValue(1);
  useEffect(() => {
    dark.value = withTiming(1 - share, { duration: 700 });
  }, [share, dark]);
  const night = useAnimatedStyle(() => ({ opacity: dark.value }));
  const warm = useAnimatedStyle(() => ({ opacity: 1 - dark.value }));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, styles.night, night]} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.warm, warm]} />
    </View>
  );
}

/** Cords from one edge of the screen to the other. */
const Cords = ({ room: { width, height }, lines }: { room: Room; lines: ReturnType<typeof hang>['lines'] }) => (
  <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
    {lines.map(({ y, sag }) => {
      const d = `M-4 ${y}Q${width / 2} ${y + sag * 2} ${width + 4} ${y}`;
      return <Path key={y} d={d} fill="none" stroke="#3b2440" strokeWidth={5} />;
    })}
    {lines.map(({ y, sag }) => {
      const d = `M-4 ${y - 0.6}Q${width / 2} ${y + sag * 2 - 0.6} ${width + 4} ${y - 0.6}`;
      return <Path key={y} d={d} fill="none" stroke="#c98a52" strokeWidth={2.2} />;
    })}
  </Svg>
);

interface HungProps {
  index: number;
  hook: Spot;
  size: number;
  round: ToysProps<Row, RowInput>['round'];
  touched: SharedValue<{ choice: number; count: number }>;
  time: SharedValue<number>;
}
/** One lantern. Lit it is awake and shines; when it is wanted it blinks; a wrong one only flickers. */
function Hung({ index, hook, size, round: { store }, touched, time }: HungProps) {
  const { calm } = useTheme();
  const name = LANTERNS[index]!;
  const mood = useStore(store, ({ game }) => {
    if (shown(game)?.choice === index) return 'shown';
    if (hint(game) === index) return 'wanted';
    if (!game.order.slice(0, game.at).includes(index)) return 'dark';
    // what is lit already steps back while the others are shown
    return game.showing === null ? 'lit' : 'dim';
  });
  const showing = useStore(store, ({ game }) => game.showing !== null);
  const wrong = useStore(store, ({ game: { last } }) =>
    last && !last.right && last.choice === index ? last.count : 0,
  );

  const light = useSharedValue(0);
  const large = useSharedValue(0);
  const swing = useSharedValue(0);
  useEffect(() => {
    if (mood === 'wanted')
      light.value = withRepeat(
        withSequence(withTiming(0.9, { duration: 420 }), withTiming(0.12, { duration: 560 })),
        -1,
      );
    else if (mood === 'dark') light.value = withTiming(0, { duration: 260 });
    else light.value = withTiming(mood === 'dim' ? 0.4 : 1, { duration: 110 });
    if (!calm) large.value = glide(mood === 'shown' || mood === 'wanted' ? 1 : 0, calm, 'pop');
  }, [mood, calm, light, large]);
  useEffect(() => {
    if (!wrong) return;
    const flame = (to: number) => withTiming(to, { duration: 80 });
    light.value = withSequence(flame(0.6), flame(0.1), flame(0.4), flame(0.05), flame(0.25), flame(0));
  }, [wrong, light]);
  // now it is the child's turn: all of them wave for a moment
  useEffect(() => {
    if (showing || calm) return;
    swing.value = withDelay(index * 70, withSequence(withTiming(9, { duration: 130 }), withSpring(0, SPRING.sway)));
  }, [showing, calm, index, swing]);
  useAnimatedReaction(
    () => touched.value,
    (now, before) => {
      if (calm || now.choice !== index || now.count === before?.count) return;
      swing.value = withSequence(withTiming(now.count % 2 ? 13 : -13, { duration: 90 }), withSpring(0, SPRING.sway));
    },
  );

  const hang = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${Math.sin(time.value * 1.2 + index * 1.9) * 2.4 + swing.value}deg` },
      { scale: 1 + large.value * 0.12 },
    ],
  }));
  const awake = useAnimatedStyle(() => ({ opacity: light.value }));
  const glow = useAnimatedStyle(() => ({
    opacity: light.value * 0.95,
    transform: [{ scale: 0.8 + light.value * 0.2 + large.value * 0.16 }],
  }));
  const wide = size * 2.3;
  return (
    <>
      <Animated.View
        style={[
          styles.glow,
          { left: hook.x - wide / 2, top: hook.y + size * HEART - wide / 2, width: wide, height: wide },
          glow,
        ]}
      />
      <Animated.View style={[styles.hung, { left: hook.x - size / 2, top: hook.y, width: size, height: size }, hang]}>
        <Drawn drawing={DARK_LANTERNS[name]} size={size} />
        <Animated.View style={[StyleSheet.absoluteFill, awake]}>
          <Drawn drawing={LIT_LANTERNS[name]} size={size} />
        </Animated.View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  night: {
    backgroundImage:
      'radial-gradient(circle at 50% 46%, rgba(26,29,92,0.34) 0%, rgba(22,24,80,0.66) 38%, rgba(15,16,58,0.88) 100%)',
  },
  warm: {
    backgroundImage:
      'linear-gradient(0deg, rgba(255,186,92,0.5) 0%, rgba(255,196,110,0.2) 34%, rgba(255,200,120,0) 62%)',
  },
  // the lights lie below all lanterns, not only below their own
  lanterns: { ...StyleSheet.absoluteFill, zIndex: 0 },
  glow: {
    position: 'absolute',
    zIndex: 1,
    backgroundImage:
      'radial-gradient(circle, rgba(255,232,150,0.95) 0%, rgba(255,206,104,0.62) 34%, rgba(255,186,84,0) 70%)',
  },
  hung: { position: 'absolute', zIndex: 2, transformOrigin: 'top' },
});
