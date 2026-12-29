/** What all eight games share: the room, the clock, Wick's sentence, "That is enough", and a moment of joy at the end. */
import type { MiniGameId } from '@game/core';
import { hash32, Rng } from '@game/core';
import type { ComponentRef } from 'react';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from 'zustand';
import { playFx } from '../fx/index.ts';
import { services } from '../services/index.ts';
import { useStageApi, useStageMissing } from '../stage/index.ts';
import { useGame } from '../state/index.ts';
import { Button, READING_WIDTH, SPACE, Speaker, useText, useTheme } from '../ui/index.ts';
import { useClock } from './clock.ts';
import type { Model, Timed } from './models/model.ts';
import { FRAME } from './numbers.ts';
import type { Box, Room } from './room.ts';
import { roomOf } from './room.ts';
import type { Round } from './round.ts';
import { startRound } from './round.ts';
import type { SoothingGameProps } from './SoothingGame.tsx';

/** What Wick can say during a game. */
export type Sentence = `games.${MiniGameId}.say` | 'games.slowly' | 'games.statue.look' | 'games.tippy-tap.dots';

/** What a game gets to draw itself. */
export interface ToysProps<State extends Timed, Input> {
  round: Round<State, Input>;
  /** Seconds of the game on the UI thread. Everything that moves by itself is a function of it, so the eye sees what the rules see. */
  clock: SharedValue<number>;
  room: Room;
  /** Key of the creature on the stage. */
  creature: string;
  tint: readonly [string, string];
}

export interface PlayProps<State extends Timed, Input> extends SoothingGameProps {
  model: Model<State, Input>;
  Toys: React.ComponentType<ToysProps<State, Input>>;
  /** What Wick says right now. */
  say(game: State, big: boolean): Sentence;
}

/** The last part of the joy, in which everything fades. */
const FADE = 250;
/** The Mist outside follows in steps, not sixty times a second. */
const STEP = 0.04;

export function Play<State extends Timed, Input>({
  spec,
  creature,
  tint,
  seed,
  onProgress,
  onDone,
  model,
  Toys,
  say,
}: PlayProps<State, Input>) {
  const little = useGame(({ player }) => player.profile.helper === 'little');
  const { bigButtons } = useTheme();
  const [round] = useState(() =>
    startRound({
      model,
      spec,
      rng: new Rng(seed ?? hash32(creature, services.clock.now())),
      big: bigButtons || little,
    }),
  );
  const clock = useClock(round);
  const { box, where, measure } = useBox();
  const phase = useStore(round.store, (now) => now.phase);
  const stage = useStageApi();
  const missing = useStageMissing();
  const shown = useSharedValue(1);

  const latest = useRef({ onProgress, onDone, missing });
  latest.current = { onProgress, onDone, missing };
  useEffect(() => {
    let told = round.share();
    return round.store.subscribe((now, before) => {
      const share = round.share();
      if (Math.abs(share - told) >= STEP || (share === 1 && told < 1)) {
        told = share;
        latest.current.onProgress?.(share);
      }
      if (now.phase === before.phase) return;
      if (now.phase === 'over') latest.current.onDone(round.score());
      if (now.phase !== 'rejoices') return;
      services.haptics.play('soft');
      if (latest.current.missing) playFx('hearts', { at: where.current, tints: [...tint] });
      else stage.cue({ cue: 'hearts', key: creature });
      shown.value = withDelay(FRAME.joy * 1000 - FADE, withTiming(0, { duration: FADE }));
    });
  }, [round, stage, creature, tint, where, shown]);

  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  if (phase === 'over') return null;
  const room = box && roomOf(box);
  return (
    <View ref={measure.ref} style={StyleSheet.absoluteFill} onLayout={measure.onLayout} pointerEvents="box-none">
      {room ? (
        <Animated.View
          style={[StyleSheet.absoluteFill, fade]}
          entering={FadeIn.duration(260)}
          pointerEvents={phase === 'rejoices' ? 'none' : 'box-none'}
        >
          <Toys round={round} clock={clock} room={room} creature={creature} tint={tint} />
          <Head round={round} room={room} say={say} />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Wick says one sentence. Whoever has had enough can stop after a while. */
function Head<State extends Timed, Input>({
  round,
  room,
  say,
}: { round: Round<State, Input>; room: Room } & Pick<PlayProps<State, Input>, 'say'>) {
  const t = useText();
  const { leftHanded } = useTheme();
  const words = useStore(round.store, ({ game }) => say(game, round.big));
  const enough = useStore(round.store, (now) => now.enough);
  return (
    <View style={[styles.head, { top: room.top + SPACE.tiny }]} pointerEvents="box-none">
      <Speaker text={t(words)} size={Math.round(Math.min(64, 64 * room.scale))} />
      {enough ? (
        <Animated.View entering={FadeIn.duration(300)} style={leftHanded ? styles.left : styles.right}>
          <Button
            label={t('games.enough')}
            icon="sign-check"
            kind="secondary"
            onPress={round.stop}
            testID="game-enough"
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Size of the parent, and where its middle is on the screen. */
function useBox() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [size, setSize] = useState<{ width: number; height: number; y: number } | null>(null);
  const where = useRef({ x: 0, y: 0 });
  const onLayout = (): void =>
    ref.current?.measureInWindow((x, y, width, height) => {
      where.current = { x: x + width / 2, y: y + height / 2 };
      setSize({ width, height, y });
    });
  const box: Box | null = size && {
    width: size.width,
    height: size.height,
    above: Math.max(0, insets.top - size.y),
    below: Math.max(0, insets.bottom - (window.height - size.y - size.height)),
  };
  return { box, where, measure: { ref, onLayout } };
}

const styles = StyleSheet.create({
  head: {
    position: 'absolute',
    alignSelf: 'center',
    width: '100%',
    maxWidth: READING_WIDTH,
    paddingHorizontal: SPACE.medium,
    gap: SPACE.small,
  },
  left: { alignSelf: 'flex-start' },
  right: { alignSelf: 'flex-end' },
});
