import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { scheduleOnRN } from 'react-native-worklets';
import { useStore } from 'zustand';
import { services } from '../../services/index.ts';
import { Drawn, glide, SPRING, useText, useTheme } from '../../ui/index.ts';
import { DARK_LANTERNS, LANTERNS, LIT_LANTERNS } from '../drawings/lanterns.ts';
import { under } from '../fingers.ts';
import type { Row, RowInput } from '../models/row.ts';
import { hint, repeated, shown } from '../models/row.ts';
import { ROW } from '../numbers.ts';
import type { ToysProps } from '../Play.tsx';
import { Again } from '../parts/Again.tsx';
import { useAmbient } from '../parts/ambient.ts';
import { Burst } from '../parts/Burst.tsx';
import { Coach } from '../parts/Coach.tsx';
import { Cords } from '../parts/Cords.tsx';
import { useFinger } from '../parts/finger.ts';
import { Glass } from '../parts/Glass.tsx';
import { Handle } from '../parts/Handle.tsx';
import { Lights } from '../parts/Lights.tsx';
import { Night } from '../parts/Night.tsx';
import { nudge } from '../parts/nudge.ts';
import { useRowEvents } from '../parts/row-events.ts';
import type { Spot } from '../room.ts';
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
  const { size, lines, hooks, again, button } = useMemo(
    () => hang(choices, room, leftHanded),
    [choices, room, leftHanded],
  );
  const showing = useStore(store, ({ game }) => game.showing !== null);
  const at = useStore(store, ({ game }) => game.at);
  const newest = useStore(store, ({ game }) => (game.last?.right ? game.last.choice : 0));

  const time = useAmbient();
  /** The finger, before the rules have answered. */
  const touched = useSharedValue({ choice: -1, count: 0 });
  /** No lantern flickers before this second of the game. One for all of them: a wild hand taps on seven. */
  const quietUntil = useRef(0);
  const stars = useSharedValue(1);

  useRowEvents(round, {
    shows: (choice) => services.audio.play('lantern-lit', bell(choice)),
    right: (choice) => {
      services.audio.play('lantern-lit', bell(choice));
      nudge('soft');
      stars.value = 0;
      stars.value = withTiming(1, { duration: 640, easing: Easing.out(Easing.quad) });
    },
    wrong: () => {
      services.audio.play('lantern-wrong');
      nudge('tick');
    },
  });

  const choose = (choice: number): void => {
    services.audio.unlock();
    round.touch({ choose: choice });
  };
  const gesture = useFinger(room, {
    down: ({ x, y }) => {
      'worklet';
      const choice = under({ x, y: y - size * HEART }, hooks, size * 0.8);
      if (choice < 0) return;
      touched.value = { choice, count: touched.value.count + 1 };
      scheduleOnRN(choose, choice);
    },
  });

  const heartOf = (choice: number): Spot => ({ x: hooks[choice]!.x, y: hooks[choice]!.y + size * HEART });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Night room={room} dark={1 - at / order.length} warm={at / order.length} />
      <View style={styles.lanterns} pointerEvents="none">
        <Cords room={room} lines={lines} />
        {hooks.map((hook, i) => (
          <Hung
            key={i}
            index={i}
            hook={hook}
            size={size}
            round={round}
            touched={touched}
            time={time}
            quietUntil={quietUntil}
          />
        ))}
      </View>
      {hooks.map((hook, i) => (
        <Handle
          key={i}
          at={{ x: hook.x, y: hook.y + size / 2 }}
          size={size}
          label={t(`games.night-lights.lantern.${LANTERNS[i]!}`)}
          onPress={() => choose(i)}
        />
      ))}
      <Burst at={heartOf(newest)} reach={size * 0.95} run={stars} />
      {/* some lanterns are lit twice: then they cannot tell how much is left */}
      {order.length > choices ? (
        <Lights at={again} radius={button * 0.82} lit={order.map((_, i) => i < at)} size={button * 0.27} />
      ) : null}
      <Glass room={room} gesture={gesture} />
      <Again at={again} size={button} showing={showing} onPress={() => round.touch({ again: true })} />
      {showing ? null : (
        <Coach
          round={round}
          room={room}
          gesture={{ kind: 'tap' }}
          at={heartOf(order[0]!)}
          label={t(`games.night-lights.lantern.${LANTERNS[order[0]!]!}`)}
          small
        />
      )}
    </View>
  );
}

interface HungProps {
  index: number;
  hook: Spot;
  size: number;
  round: ToysProps<Row, RowInput>['round'];
  touched: SharedValue<{ choice: number; count: number }>;
  time: SharedValue<number>;
  quietUntil: React.RefObject<number>;
}
/** One lantern. Lit it is awake and shines; when it is wanted it blinks; a wrong one only flickers. */
function Hung({ index, hook, size, round: { store }, touched, time, quietUntil }: HungProps) {
  const { calm } = useTheme();
  const name = LANTERNS[index]!;
  const mood = useStore(store, ({ game }) => {
    if (shown(game)?.choice === index) return 'shown';
    if (hint(game) === index) return 'wanted';
    if (!repeated(game, index)) return 'dark';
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
        withSequence(withTiming(0.9, { duration: 450 }), withTiming(0.12, { duration: 600 })),
        -1,
      );
    else if (mood === 'dark') light.value = withTiming(0, { duration: 260 });
    else light.value = withTiming(mood === 'dim' ? 0.4 : 1, { duration: 110 });
    if (!calm) large.value = glide(mood === 'shown' || mood === 'wanted' ? 1 : 0, calm, 'pop');
  }, [mood, calm, light, large]);
  useEffect(() => {
    if (!wrong) return;
    const { game } = store.getState();
    if (game.time < quietUntil.current) return;
    quietUntil.current = game.time + (calm ? 1 : 2) / ROW.flashes;
    const flame = (to: number, duration = 80) => withTiming(to, { duration });
    // one that is lit already goes on shining afterwards
    const after = repeated(game, index) ? 1 : 0;
    light.value = calm
      ? withSequence(flame(0.4, 260), flame(after, 420))
      : withSequence(flame(0.6), flame(0.1), flame(0.4), flame(after));
  }, [wrong, calm, store, index, light, quietUntil]);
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
      <Animated.View
        style={[styles.hung, { left: hook.x - size / 2, top: hook.y, width: size, height: size }, hang]}
        testID={mood === 'shown' ? `game-shows-${index}` : undefined}
      >
        <Drawn drawing={DARK_LANTERNS[name]} size={size} />
        <Animated.View style={[StyleSheet.absoluteFill, awake]} testID="lantern-light">
          <Drawn drawing={LIT_LANTERNS[name]} size={size} />
        </Animated.View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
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
