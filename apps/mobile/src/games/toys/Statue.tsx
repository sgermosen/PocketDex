import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useStore } from 'zustand';
import { MistVeil, mistAtTheEdge } from '../../fx/index.ts';
import { services } from '../../services/index.ts';
import { useOverTheEdge, useStageApi } from '../../stage/index.ts';
import { colours, Drawn, Icon, SPRING, useText, useTheme } from '../../ui/index.ts';
import { SHUT_EYES, SHY_EYES } from '../drawings/shy-eyes.ts';
import type { Statue as State, StatueInput } from '../models/statue.ts';
import { STATUE } from '../numbers.ts';
import type { ToysProps } from '../Play.tsx';
import { useAmbient } from '../parts/ambient.ts';
import { Coach } from '../parts/Coach.tsx';
import { useFinger } from '../parts/finger.ts';
import { Glass } from '../parts/Glass.tsx';
import { Handle } from '../parts/Handle.tsx';
import { Lights } from '../parts/Lights.tsx';
import { nudge } from '../parts/nudge.ts';
import { Pad } from '../parts/Pad.tsx';
import type { Spot } from '../room.ts';

const FELT = '#c9b8f0';
const PRINT = '#8d78cf';
const RINGS = [0, 1, 2];
/** A finger is only told again when it has moved this far. */
const TREMBLE = 1.5;

/** Somebody shy hides in the Mist. While a hand rests quite still, or nobody touches anything, it dares to look out. */
export function Statue({ round, room, creature }: ToysProps<State, StatueInput>) {
  const { store, big } = round;
  const t = useText();
  const { leftHanded } = useTheme();
  const stage = useStageApi();
  const { steps, still } = store.getState().game;
  const mood = useStore(store, ({ game }) => game.mood);
  const rests = useStore(store, ({ game }) => game.rests !== null);
  const done = useStore(store, ({ game }) => game.done);
  const joy = useStore(store, ({ phase }) => phase === 'rejoices');
  const { hands, middle, scale } = room;
  const size = Math.round(118 * scale);
  const more = Math.max(1, scale);
  const at: Spot = { x: hands.middle.x, y: hands.bottom - size / 2 - 6 };

  const mist = joy ? 0 : mood === 'peeks' ? STATUE.shown : STATUE.hidden;
  const veil = useSharedValue<number>(STATUE.hidden);
  useEffect(() => {
    veil.value = withTiming(mist, { duration: mood === 'ducks' ? 240 : 700, easing: Easing.inOut(Easing.quad) });
  }, [mist, mood, veil]);
  useOverTheEdge(mistAtTheEdge(mist));

  const time = useAmbient();
  const finger = useSharedValue<Spot>(at);
  /** 0-1, a finger rests. */
  const rest = useSharedValue(0);
  const wobble = useSharedValue(0);

  useEffect(
    () =>
      store.subscribe(({ game }, before) => {
        if (game.done > before.game.done) nudge('soft');
        if (game.mood === before.game.mood) return;
        if (game.mood === 'peeks') {
          services.audio.play('peek-out');
          stage.cue({ cue: 'clip', key: creature, clip: 'wave' });
        } else if (game.mood === 'ducks') {
          services.audio.play('peek-hide');
          nudge('tick');
          wobble.value = withSequence(withTiming(7, { duration: 70 }), withSpring(0, SPRING.sway));
        }
      }),
    [store, stage, creature, wobble],
  );

  const touch = (spot: Spot): void => {
    services.audio.unlock();
    round.touch({ at: spot });
  };
  const lift = (): void => round.touch({ lift: true });
  const told = useSharedValue<Spot>(at);
  const lie = (spot: Spot): void => {
    'worklet';
    finger.value = spot;
    told.value = spot;
    rest.value = withTiming(1, { duration: 260 });
  };
  const leave = (): void => {
    'worklet';
    rest.value = withTiming(0, { duration: 200 });
  };
  const gesture = useFinger(
    room,
    {
      down: (spot) => {
        'worklet';
        lie(spot);
        scheduleOnRN(touch, spot);
      },
      move: (spot) => {
        'worklet';
        if (Math.hypot(spot.x - told.value.x, spot.y - told.value.y) < TREMBLE) return;
        // the rings only follow a finger that has really gone somewhere else
        if (Math.hypot(spot.x - finger.value.x, spot.y - finger.value.y) > still) finger.value = spot;
        told.value = spot;
        scheduleOnRN(touch, spot);
      },
      up: () => {
        'worklet';
        leave();
        scheduleOnRN(lift);
      },
    },
    { at, size },
  );
  /** With a switch or a screen reader. Many who play like that see the pad very well. */
  const layOrLift = (): void => {
    if (rests) {
      leave();
      lift();
    } else {
      lie(at);
      touch(at);
    }
  };

  const shakes = useAnimatedStyle(() => ({ transform: [{ rotate: `${wobble.value}deg` }] }));
  const print = size * 0.58;
  const eyes = 104 * scale;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <MistVeil amount={veil} style={room.screen} />
      <Eyes
        at={{ x: middle.x, y: Math.max(middle.y - room.height * 0.02, room.head.bottom + eyes * 0.36) }}
        size={eyes}
        mood={mood}
      />
      {RINGS.map((i) => (
        <Ring key={i} turn={i} finger={finger} rest={rest} time={time} size={size} />
      ))}
      <Animated.View
        style={[StyleSheet.absoluteFill, { transformOrigin: [at.x, at.y, 0] }, shakes]}
        pointerEvents="none"
      >
        <Pad at={at} size={size} colour={FELT} glow={rest} down={rest}>
          {big ? (
            <Looking size={print} time={time} />
          ) : (
            <Icon name={leftHanded ? 'sign-left-hand' : 'sign-right-hand'} size={print} color={PRINT} />
          )}
        </Pad>
        <Lights
          at={at}
          radius={size / 2 + 22 * more}
          lit={Array.from({ length: steps }, (_, i) => i < done)}
          size={18 * more}
        />
      </Animated.View>
      <Handle
        at={at}
        size={size}
        label={t(big ? 'games.statue.look' : 'games.statue.hand')}
        held={big ? undefined : rests}
        onPress={layOrLift}
      />
      {big ? null : (
        <Coach round={round} room={room} gesture={{ kind: 'hold' }} at={at} label={t('games.statue.hand')} />
      )}
      <Glass room={room} gesture={gesture} />
    </View>
  );
}

/** All that can be seen of it while it hides. */
function Eyes({ at, size, mood }: { at: Spot; size: number; mood: State['mood'] }) {
  const { calm } = useTheme();
  const shown = useSharedValue(0);
  useEffect(() => {
    // the Mist has to be thick again first
    shown.value = withTiming(mood === 'peeks' ? 0 : 1, { duration: mood === 'peeks' ? 260 : 420 });
  }, [mood, shown]);
  const time = useAmbient();
  const style = useAnimatedStyle(() => {
    // a blink now and then
    const blink = calm ? 0 : Math.max(0, 1 - Math.abs((time.value % 2.9) - 2.7) * 9);
    return {
      opacity: shown.value * 0.92,
      transform: [{ translateY: (1 - shown.value) * 18 + Math.sin(time.value * 1.4) * 2 }, { scaleY: 1 - blink * 0.9 }],
    };
  });
  return (
    <Animated.View
      style={[{ position: 'absolute', left: at.x - size / 2, top: at.y - size / 2 }, style]}
      pointerEvents="none"
      aria-hidden
      testID="shy-eyes"
    >
      <Drawn drawing={mood === 'ducks' ? SHUT_EYES : SHY_EYES} size={size} />
    </Animated.View>
  );
}

/** With big buttons nobody has to do anything: an eye that looks up says it. */
function Looking({ size, time }: { size: number; time: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const blink = Math.max(0, 1 - Math.abs((time.value % 3.4) - 3.2) * 9);
    return { transform: [{ translateY: Math.sin(time.value * 1.6) * 2 }, { scaleY: 1 - blink * 0.85 }] };
  });
  return (
    <Animated.View style={style}>
      <Icon name="sign-eye" size={size} color={PRINT} />
    </Animated.View>
  );
}

interface RingProps {
  turn: number;
  finger: SharedValue<Spot>;
  rest: SharedValue<number>;
  time: SharedValue<number>;
  size: number;
}
/** Quiet water around a finger that rests. */
function Ring({ turn, finger, rest, time, size }: RingProps) {
  const style = useAnimatedStyle(() => {
    const way = (time.value * 0.28 + (turn + 0.6) / RINGS.length) % 1;
    return {
      opacity: rest.value * Math.sin(way * Math.PI) * 0.85,
      transform: [
        { translateX: finger.value.x - size / 2 },
        { translateY: finger.value.y - size / 2 },
        { scale: 0.7 + way * 1.1 },
      ],
    };
  });
  return (
    <Animated.View
      style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }, style]}
      pointerEvents="none"
    />
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', left: 0, top: 0, borderWidth: 3, borderColor: colours.paperLight },
});
