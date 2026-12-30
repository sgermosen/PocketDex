import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { FrameInfo } from 'react-native-reanimated';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { useStore } from 'zustand';
import { services } from '../../services/index.ts';
import { useStageApi } from '../../stage/index.ts';
import { colours, Drawn, glide, Toy, useText, useTheme, vinyl } from '../../ui/index.ts';
import { CRADLE, CUSHIONS, KEEL, TIPS } from '../drawings/cradle.ts';
import { DARK_LANTERNS, LIT_LANTERNS } from '../drawings/lanterns.ts';
import { under } from '../fingers.ts';
import type { LullabyInput, Lullaby as State } from '../models/lullaby.ts';
import { nursery, THICK, WIDEST } from '../nursery.ts';
import type { ToysProps } from '../Play.tsx';
import { useAmbient } from '../parts/ambient.ts';
import { Coach } from '../parts/Coach.tsx';
import { Cords } from '../parts/Cords.tsx';
import { useFinger } from '../parts/finger.ts';
import { Glass } from '../parts/Glass.tsx';
import { Handle } from '../parts/Handle.tsx';
import { Night } from '../parts/Night.tsx';
import { nudge } from '../parts/nudge.ts';
import { Shine, useShining } from '../parts/Shine.tsx';
import type { Spot } from '../room.ts';

/** How dark the evening gets. */
const EVENING = 0.78;
/** The same for a cradle in the wind, for one that a finger holds, and for one that leans over to a cushion. */
const FREE = { pull: 9, drag: 0.8 };
const HELD = { pull: 170, drag: 22 };
const LEANS = { pull: 11, drag: 4.6 };
/** Without any swinging by itself. */
const CALM = { pull: 11, drag: 6.6 };
/** Degrees over to a cushion. */
const LEAN = 25;
/** Points of the finger that are told to the rules at once. */
const HANDFUL = 5;
const PAPER = vinyl(colours.paper);
const SIDES = ['moon', 'star'] as const;

/** A crescent moon is a cradle. It is rocked slowly, the evening comes, and one star after the other lights up. */
export function Lullaby({ round, room, creature }: ToysProps<State, LullabyInput>) {
  const { store, big } = round;
  const t = useText();
  const { calm } = useTheme();
  const stage = useStageApi();
  const { steps } = store.getState().game;
  const place = useMemo(() => nursery(steps, room), [steps, room]);
  const swings = useStore(store, ({ game }) => game.swings);

  const time = useAmbient();
  const angle = useSharedValue(0);
  const speed = useSharedValue(0);
  const aim = useSharedValue(0);
  const manner = useSharedValue(calm ? CALM : FREE);

  const frame = useCallback(
    ({ timeSincePreviousFrame }: FrameInfo) => {
      'worklet';
      const { pull, drag } = manner.value;
      // small steps, so that a slow phone does not make it jump
      let left = Math.min(100, timeSincePreviousFrame ?? 16) / 1000;
      while (left > 0) {
        const s = Math.min(0.012, left);
        speed.value += ((aim.value - angle.value) * pull - speed.value * drag) * s;
        angle.value += speed.value * s;
        left -= s;
      }
    },
    [manner, speed, aim, angle],
  );
  useFrameCallback(frame);

  useEffect(
    () =>
      store.subscribe(({ game }, before) => {
        if (game.touched !== before.game.touched) {
          manner.value = LEANS;
          aim.value = before.game.cushion === 0 ? LEAN : -LEAN;
        }
        if (game.swings === before.game.swings) return;
        const share = game.swings / game.steps;
        // the song has two halves, there and back, and gets quieter every time
        if (game.swings % 2 === 1) services.audio.play('lullaby-sway', { volume: 1 - share * 0.7 });
        nudge('tick');
        if (share === 1) stage.cue({ cue: 'clip', key: creature, clip: 'sleep' });
      }),
    [store, stage, creature, manner, aim],
  );

  const move = (points: number): void => round.touch({ move: points });
  const lift = (): void => round.touch({ lift: true });
  const unlock = (): void => services.audio.unlock();
  const push = (cushion: 0 | 1): void => {
    unlock();
    round.touch({ cushion });
  };

  const { pivot, cradle, cord, cushion, cushions } = place;
  const arm = cord + cradle * 0.4;
  const middle: Spot = { x: pivot.x, y: pivot.y + arm };
  const told = useSharedValue(0);
  /** The cushion under the finger. -1 = none, it holds the moon. */
  const side = useSharedValue(-1);
  const [pressed, setPressed] = useState(-1);
  const gesture = useFinger(
    room,
    {
      down: (at) => {
        'worklet';
        side.value = big ? under(at, cushions, cushion / 2 + THICK) : -1;
        if (side.value >= 0) {
          scheduleOnRN(setPressed, side.value);
          return scheduleOnRN(push, side.value as 0 | 1);
        }
        told.value = 0;
        manner.value = HELD;
        aim.value = angle.value;
        scheduleOnRN(unlock);
      },
      move: (_, way) => {
        'worklet';
        if (side.value >= 0) return;
        // to the right is a turn to the left when something hangs
        const to = aim.value - ((way.x / arm) * 180) / Math.PI;
        aim.value = Math.max(-WIDEST, Math.min(WIDEST, to));
        told.value += way.x;
        if (Math.abs(told.value) < HANDFUL) return;
        scheduleOnRN(move, told.value);
        told.value = 0;
      },
      up: () => {
        'worklet';
        if (side.value >= 0) return scheduleOnRN(setPressed, -1);
        manner.value = calm ? CALM : FREE;
        aim.value = 0;
        scheduleOnRN(lift);
      },
    },
    // two thumbs can touch the cushions in turn
    big ? null : { at: middle, size: cradle },
  );

  const rocks = useAnimatedStyle(() => ({
    transform: [{ rotate: `${angle.value + Math.sin(time.value * 1.3) * 1.6}deg` }],
  }));
  const tips = TIPS.y * (cradle / 48);
  const high = cord + (KEEL / 48) * cradle - tips;
  const thick = Math.max(1, room.scale);
  const tie = (x: number): string => `M${cradle / 2} 0L${(x / 48) * cradle} ${cord}`;
  /** The glove takes hold of the moon here, that far from its middle. */
  const grip = Math.min(65, cradle * 0.42);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Night room={room} dark={(swings / steps) * EVENING} />
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Cords room={room} lines={[place.line]} />
        <Animated.View
          style={[styles.pendulum, { left: pivot.x - cradle / 2, top: pivot.y, width: cradle, height: high }, rocks]}
        >
          <Svg width={cradle} height={cord} style={styles.cords}>
            <Path d={tie(TIPS.left) + tie(TIPS.right)} stroke="#3b2440" strokeWidth={4.6 * thick} />
            <Path d={tie(TIPS.left) + tie(TIPS.right)} stroke="#e9c58c" strokeWidth={2 * thick} />
          </Svg>
          <View style={{ position: 'absolute', left: 0, top: cord - tips }}>
            <Drawn drawing={CRADLE} size={cradle} />
          </View>
        </Animated.View>
        {place.stars.map((spot, i) => (
          <Star key={i} at={spot} size={place.star} lit={i < swings} />
        ))}
      </View>
      <Handle
        at={middle}
        size={cradle}
        label={t('games.lullaby.cradle')}
        onPress={() => push(store.getState().game.cushion)}
      />
      {big
        ? SIDES.map((name, i) => (
            <Cushion
              key={name}
              side={i as 0 | 1}
              at={cushions[i]!}
              size={cushion}
              label={t(`games.lullaby.${name}`)}
              held={pressed === i}
              round={round}
              onPress={push}
            />
          ))
        : null}
      <Glass room={room} gesture={gesture} />
      <Coach
        round={round}
        room={room}
        gesture={
          big
            ? { kind: 'tap' }
            : {
                kind: 'path',
                points: [
                  { x: 0, y: 0 },
                  { x: grip * 2, y: -8 },
                  { x: 0, y: 0 },
                ],
                ms: 3600,
              }
        }
        at={big ? cushions[0] : { x: middle.x - grip, y: middle.y - cradle * 0.1 }}
        small
        label={t('games.lullaby.cradle')}
      />
    </View>
  );
}

/** A small star lantern on the line. It lights up with a swing and stays. */
function Star({ at, size, lit }: { at: Spot; size: number; lit: boolean }) {
  const { calm } = useTheme();
  const light = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    light.value = glide(lit ? 1 : 0, calm, 'pop');
  }, [lit, calm, light]);
  const pops = useAnimatedStyle(() => ({ transform: [{ scale: 1 + light.value * 0.16 }] }));
  const awake = useAnimatedStyle(() => ({ opacity: light.value }));
  return (
    <>
      <Shine at={{ x: at.x, y: at.y + size * 0.56 }} size={size * 2.2} light={light} />
      <Animated.View
        style={[styles.star, { left: at.x - size / 2, top: at.y, width: size, height: size }, pops]}
        pointerEvents="none"
      >
        <Drawn drawing={DARK_LANTERNS.star} size={size} />
        <Animated.View style={[StyleSheet.absoluteFill, awake]}>
          <Drawn drawing={LIT_LANTERNS.star} size={size} />
        </Animated.View>
      </Animated.View>
    </>
  );
}

interface CushionProps {
  side: 0 | 1;
  at: Spot;
  size: number;
  label: string;
  /** A finger lies on it. */
  held: boolean;
  round: ToysProps<State, LullabyInput>['round'];
  onPress(side: 0 | 1): void;
}
/**
 * Two cushions, one after the other. The one that is next shines as soon as the cradle has arrived on the other side. The glass above
 * them takes the finger, so `onPress` is only for screen readers and keys.
 */
function Cushion({ side, at, size, label, held, round: { store }, onPress }: CushionProps) {
  const next = useStore(store, ({ game }) => game.cushion === side && game.time - game.touched >= game.slow);
  const light = useShining(next ? 'calls' : 'off');
  return (
    <>
      <Shine at={at} size={size * 1.7} light={light} />
      <View style={{ position: 'absolute', left: at.x - size / 2, top: at.y - size / 2 }}>
        <Toy
          label={label}
          onPress={() => onPress(side)}
          colour={PAPER}
          round={size / 2}
          thick={THICK}
          held={held}
          feeling={null}
          style={{ width: size, height: size + THICK, minWidth: size }}
          testID={`game-${SIDES[side]}`}
        >
          <Drawn drawing={CUSHIONS[side]} size={size * 0.74} />
        </Toy>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  pendulum: { position: 'absolute', transformOrigin: 'top' },
  cords: { position: 'absolute' },
  star: { position: 'absolute', transformOrigin: 'top' },
});
