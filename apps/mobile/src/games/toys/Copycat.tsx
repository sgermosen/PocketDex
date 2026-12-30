import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { TrailDust } from '../../fx/index.ts';
import { services } from '../../services/index.ts';
import { useStageApi } from '../../stage/index.ts';
import { colours, Drawn, glide, SHADOW, Toy, useText, useTheme, vinyl } from '../../ui/index.ts';
import type { DanceFloor } from '../dance-floor.ts';
import { danceFloor, MAT } from '../dance-floor.ts';
import { ARROW_COLOURS, ARROW_SHADES, ARROWS } from '../drawings/arrows.ts';
import { under } from '../fingers.ts';
import type { Row, RowInput } from '../models/row.ts';
import { hint, MOVES, shown, swiped } from '../models/row.ts';
import { ROW } from '../numbers.ts';
import type { ToysProps } from '../Play.tsx';
import { Again } from '../parts/Again.tsx';
import { Burst } from '../parts/Burst.tsx';
import { Coach } from '../parts/Coach.tsx';
import { useFinger } from '../parts/finger.ts';
import { Glass } from '../parts/Glass.tsx';
import { nudge } from '../parts/nudge.ts';
import { useRowEvents } from '../parts/row-events.ts';
import { Shine, useShining } from '../parts/Shine.tsx';
import type { Spot } from '../room.ts';

/** How long the arrow of a child's own move can be seen, in ms. */
const MINE = 420;
const SOUNDS = ['copy-move-1', 'copy-move-2', 'copy-move-3', 'copy-move-4'] as const;
const PAPER = vinyl(colours.paper);

interface Dance {
  move: number;
  ms: number;
  /** The same move twice is danced twice. */
  count: number;
}

/** Four plush arrows dance around the creature. Then a child dances the same steps, with a swipe or with the arrows below. */
export function Copycat({ round, room }: ToysProps<Row, RowInput>) {
  const { store } = round;
  const t = useText();
  const { leftHanded } = useTheme();
  const stage = useStageApi();
  const { order, each } = store.getState().game;
  const floor = useMemo(() => danceFloor(order.length, room, leftHanded), [order.length, room, leftHanded]);
  const showing = useStore(store, ({ game }) => game.showing !== null);
  const at = useStore(store, ({ game }) => game.at);
  const dancing = useStore(store, ({ game }) => shown(game)?.choice);
  const wanted = useStore(store, ({ game }) => hint(game));
  const [dance, setDance] = useState<Dance | null>(null);
  const stars = useSharedValue(1);
  const step = (move: number, ms: number): void => {
    services.audio.play(SOUNDS[move]!);
    setDance((before) => ({ move, ms, count: (before?.count ?? 0) + 1 }));
  };

  useRowEvents(round, {
    shows: (move) => step(move, each * ROW.lit * 1000),
    right: (move) => {
      step(move, MINE);
      nudge('soft');
      stars.value = 0;
      stars.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.quad) });
      stage.cue({ cue: 'mistPuff' });
    },
    wrong: () => {
      services.audio.play('ui-soft-no');
      nudge('tick');
    },
  });

  const choose = (move: number): void => {
    services.audio.unlock();
    round.touch({ choose: move });
  };

  const finger = useSharedValue<Spot | null>(null);
  const start = useSharedValue<Spot | null>(null);
  /** The arrow under the finger. A swipe can begin there as well, so it only counts when the finger goes without one. -1 = none. */
  const arrow = useSharedValue(-1);
  const [pressed, setPressed] = useState(-1);
  const { buttons, button, thick } = floor;
  const gesture = useFinger(room, {
    down: (at) => {
      'worklet';
      start.value = at;
      arrow.value = under(at, buttons, button / 2 + thick);
      if (arrow.value >= 0) scheduleOnRN(setPressed, arrow.value);
    },
    move: (at) => {
      'worklet';
      finger.value = at;
      if (!start.value) return;
      const move = swiped(at.x - start.value.x, at.y - start.value.y);
      if (move === null) return;
      // one swipe is one step, however long it is
      start.value = null;
      scheduleOnRN(setPressed, -1);
      scheduleOnRN(choose, move);
    },
    up: (lifted) => {
      'worklet';
      finger.value = null;
      if (lifted && start.value && arrow.value >= 0) scheduleOnRN(choose, arrow.value);
      scheduleOnRN(setPressed, -1);
    },
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {dance ? (
        <>
          <Burst
            at={floor.stages[dance.move]!}
            reach={74 * room.scale}
            run={stars}
            colour={ARROW_COLOURS[dance.move]!}
          />
          <Dancer key={dance.count} dance={dance} floor={floor} middle={room.middle} />
        </>
      ) : null}
      <Steps floor={floor} order={order} at={at} />
      <TrailDust at={finger} colour={colours.honey} />
      <View style={[styles.mat, matOf(floor)]} pointerEvents="none" />
      {MOVES.map((name, move) => (
        <ArrowButton
          key={name}
          move={move}
          label={t(`games.copycat.${name}`)}
          floor={floor}
          held={dancing === move || pressed === move}
          shown={dancing === move}
          wanted={wanted === move}
          onPress={() => choose(move)}
        />
      ))}
      <Glass room={room} gesture={gesture} />
      <Again at={floor.again} size={floor.other} showing={showing} onPress={() => round.touch({ again: true })} />
      {showing ? null : (
        <Coach
          round={round}
          room={room}
          gesture={{ kind: 'tap' }}
          at={floor.buttons[order[0]!]!}
          label={t(`games.copycat.${MOVES[order[0]!]!}`)}
          small
        />
      )}
    </View>
  );
}

/** One arrow jumps out of the creature's shadow, in its own direction. */
function Dancer({
  dance: { move, ms },
  floor: { stages, dancer: size },
  middle,
}: {
  dance: Dance;
  floor: DanceFloor;
  middle: Spot;
}) {
  const { calm } = useTheme();
  const to = stages[move]!;
  const [dx, dy] = [to.x - middle.x, to.y - middle.y];
  const upright = move % 2 === 0;
  const seen = useSharedValue(0);
  const way = useSharedValue(calm ? 1 : 0.45);
  useEffect(() => {
    seen.value = withSequence(withTiming(1, { duration: 90 }), withDelay(ms - 90, withTiming(0, { duration: 160 })));
    if (!calm) way.value = glide(1, calm, 'pop');
  }, [seen, way, ms, calm]);
  const jump = useAnimatedStyle(() => {
    // the faster it goes, the longer it gets
    const stretch = calm ? 0 : (1 - way.value) * 0.5;
    return {
      opacity: seen.value,
      transform: [
        { translateX: middle.x + dx * way.value - size / 2 },
        { translateY: middle.y + dy * way.value - size / 2 },
        { scaleX: 1 + (upright ? -stretch : stretch) },
        { scaleY: 1 + (upright ? stretch : -stretch) },
      ],
    };
  });
  return (
    <Animated.View style={[styles.dancer, jump]} pointerEvents="none" aria-hidden>
      <View style={{ left: size * 0.03, top: size * 0.07 }}>
        <Drawn drawing={ARROW_SHADES[move]!} size={size} />
      </View>
      <View style={StyleSheet.absoluteFill}>
        <Drawn drawing={ARROWS[move]!} size={size} />
      </View>
    </Animated.View>
  );
}

/** A patch for every step. The arrows that were danced already lie on them. */
function Steps({ floor: { slot, slots }, order, at }: { floor: DanceFloor; order: readonly number[]; at: number }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      {slots.map(({ x, y }, i) => (
        <View
          key={i}
          style={[
            styles.slot,
            { left: x - slot / 2, top: y - slot / 2, width: slot, height: slot, borderRadius: slot * 0.32 },
            i === at ? styles.next : null,
          ]}
        >
          {i < at ? <Drawn drawing={ARROWS[order[i]!]!} size={slot * 0.86} /> : null}
        </View>
      ))}
    </View>
  );
}

interface ArrowButtonProps {
  move: number;
  label: string;
  floor: DanceFloor;
  /** A finger lies on it, or the game dances it: then it goes down by itself. */
  held: boolean;
  /** The game dances it. */
  shown: boolean;
  /** It is the next one, and somebody needs help. */
  wanted: boolean;
  onPress(): void;
}
/** The glass above it takes the finger, so `onPress` is only for screen readers and keys. */
function ArrowButton({ move, label, floor, held, shown, wanted, onPress }: ArrowButtonProps) {
  const { button, thick, buttons } = floor;
  const { x, y } = buttons[move]!;
  const light = useShining(wanted ? 'calls' : shown ? 'on' : 'off');
  return (
    <>
      <Shine at={{ x, y }} size={button * 1.7} light={light} />
      <View
        style={{ position: 'absolute', left: x - button / 2, top: y - button / 2 }}
        testID={shown ? `game-shows-${move}` : undefined}
      >
        <Toy
          label={label}
          onPress={onPress}
          colour={PAPER}
          round={button / 2}
          thick={thick}
          held={held}
          feeling={null}
          style={{ width: button, height: button + thick, minWidth: button }}
          testID={`game-${MOVES[move]!}`}
        >
          <Drawn drawing={ARROWS[move]!} size={button * 0.72} />
        </Toy>
      </View>
    </>
  );
}

/** Felt below the four buttons, so that they are one thing. */
function matOf({ button, thick, buttons }: DanceFloor) {
  const [up, right, down, left] = buttons as readonly [Spot, Spot, Spot, Spot];
  const half = button / 2 + MAT;
  return {
    left: left.x - half,
    top: up.y - half,
    width: right.x - left.x + half * 2,
    height: down.y - up.y + half * 2 + thick,
    borderRadius: half * 1.4,
  };
}

const styles = StyleSheet.create({
  dancer: { position: 'absolute', left: 0, top: 0 },
  slot: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,250,238,0.78)',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colours.stitch,
  },
  next: { backgroundColor: colours.paperLight, borderStyle: 'solid', borderColor: colours.honeyDeep },
  mat: {
    position: 'absolute',
    backgroundColor: 'rgba(120,84,150,0.42)',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,245,225,0.7)',
    boxShadow: SHADOW.low,
  },
});
