/** What all eight games share: the room, the clock, Wick's sentence, "That is enough", and a moment of joy at the end. */
import type { MiniGameId } from '@game/core';
import { hash32, Rng } from '@game/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from 'zustand';
import { playFx } from '../fx/index.ts';
import { useArrived } from '../nav/index.ts';
import { services } from '../services/index.ts';
import { useStageApi, useStageMissing } from '../stage/index.ts';
import { useGame } from '../state/index.ts';
import { Button, READING_WIDTH, SPACE, Speaker, TOUCH, useSize, useText, useTheme } from '../ui/index.ts';
import { useClock } from './clock.ts';
import type { Model, Timed } from './models/model.ts';
import { playsBig } from './models/model.ts';
import { FRAME } from './numbers.ts';
import { nudge } from './parts/nudge.ts';
import { readerIsOn } from './parts/reader.ts';
import type { Box, Room } from './room.ts';
import { clamp, roomOf } from './room.ts';
import type { Round } from './round.ts';
import { startRound } from './round.ts';
import type { SoothingGameProps } from './SoothingGame.tsx';

/** What Wick can say during a game. */
export type Sentence =
  | `games.${MiniGameId}.say`
  | 'games.slowly'
  | 'games.statue.look'
  | 'games.tippy-tap.dots'
  | 'games.night-lights.turn'
  | 'games.copycat.turn';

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

/** Wick's face beside his sentence. */
const WICK = 64;
/** The Mist outside follows in steps, not sixty times a second. */
const STEP = 0.04;
/** A screen needs a third of this time to come in. */
const LONGEST_WAY = 1200;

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
  const { bigButtons, calm } = useTheme();
  const [round] = useState(() =>
    startRound({
      model,
      spec,
      rng: new Rng(seed ?? hash32(creature, services.clock.now())),
      big: playsBig(model, { big: bigButtons || little, calm, reader: readerIsOn() }),
    }),
  );
  const { room, view } = useRoomOfGame();
  const clock = useClock(round, room !== null);
  const phase = useStore(round.store, (now) => now.phase);
  const stage = useStageApi();
  const missing = useStageMissing();
  const shown = useSharedValue(1);

  const latest = useRef({ onProgress, onDone, missing, room });
  latest.current = { onProgress, onDone, missing, room };
  useEffect(() => {
    let told = round.share();
    return round.store.subscribe((now, before) => {
      const share = round.share();
      if (Math.abs(share - told) >= STEP || (share === 1 && told < 1)) {
        told = share;
        latest.current.onProgress?.(share);
      }
      if (now.phase === before.phase || now.phase === 'plays') return;
      if (now.phase === 'over') return latest.current.onDone(round.score());
      const joy = now.phase === 'rejoices' ? FRAME.joy - FRAME.fade : 0;
      shown.value = withDelay(joy * 1000, withTiming(0, { duration: FRAME.fade * 1000 }));
      if (!joy) return;
      nudge('soft');
      const { missing: drawn, room: place } = latest.current;
      if (!drawn) stage.cue({ cue: 'hearts', key: creature });
      else if (place)
        playFx('hearts', {
          at: { x: place.origin.x + place.middle.x, y: place.origin.y + place.middle.y },
          tints: [...tint],
        });
    });
  }, [round, stage, creature, tint, shown]);

  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  if (phase === 'over') return null;
  return (
    <View {...view} style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {room ? (
        <Animated.View
          style={[StyleSheet.absoluteFill, fade]}
          entering={FadeIn.duration(260)}
          pointerEvents={phase === 'waits' || phase === 'plays' ? 'box-none' : 'none'}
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
  const { below } = room.head;
  const words = useStore(round.store, ({ game }) => say(game, round.big));
  const enough = useStore(round.store, (now) => now.enough);
  const stop = enough ? (
    <Animated.View entering={FadeIn.duration(300)} style={leftHanded ? styles.left : styles.right}>
      <Button
        label={t('games.enough')}
        icon="sign-check"
        kind="secondary"
        lines={1}
        onPress={round.stop}
        testID="game-enough"
      />
    </Animated.View>
  ) : null;
  return (
    <View style={[styles.head, { top: room.top + SPACE.tiny }]} pointerEvents="box-none">
      <Speaker
        text={t(words)}
        size={Math.round(WICK * clamp(room.scale, 0.8, 1.3))}
        // the place of the button is there from the beginning, so nothing moves when it comes
        title={below ? <View style={styles.beside}>{stop}</View> : null}
      />
      {below ? null : stop}
    </View>
  );
}

/** The place that the parent leaves for the game. null until it is measured, and that has to wait until the screen stands still. */
function useRoomOfGame() {
  const [free, view] = useSize();
  const { ref } = view;
  const arrived = useArrived();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const [size, setSize] = useState<Pick<Box, 'origin' | 'width' | 'height'> | null>(null);
  const measure = useCallback((): void => {
    ref.current?.measureInWindow((x, y, width, height) => {
      // no size yet: it is asked again as soon as there is one
      if (width && height) setSize({ origin: { x, y }, width, height });
    });
  }, [ref]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another size is another place
  useEffect(() => {
    // when the screen wakes up it glides in a second time, and until then the old place is right
    if (arrived) return measure();
    // whatever happens to its way in: nobody sits in front of an empty picture
    const timer = setTimeout(measure, LONGEST_WAY);
    return () => clearTimeout(timer);
  }, [arrived, measure, free]);
  const { top, bottom } = insets;
  // the same room as long as nothing has changed: the toys hang on it
  const room = useMemo(
    () => size && roomOf({ ...size, window: { width, height, above: top, below: bottom }, letters: fontScale }),
    [size, top, bottom, width, height, fontScale],
  );
  return { room, view };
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
  left: { alignSelf: 'flex-start', maxWidth: '100%' },
  right: { alignSelf: 'flex-end', maxWidth: '100%' },
  beside: { minHeight: TOUCH },
});
