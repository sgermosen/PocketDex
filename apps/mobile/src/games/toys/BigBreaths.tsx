import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useStore } from 'zustand';
import { services } from '../../services/index.ts';
import { useStageApi } from '../../stage/index.ts';
import { colours, Icon, Ink, SHADOW, useText, useTheme, Words } from '../../ui/index.ts';
import { breathing, WORD } from '../breathing.ts';
import { PaperLantern } from '../drawings/PaperLantern.tsx';
import type { BreathInput, Breaths } from '../models/big-breaths.ts';
import { breathAt } from '../models/big-breaths.ts';
import type { ToysProps } from '../Play.tsx';
import { Coach } from '../parts/Coach.tsx';
import { useFinger } from '../parts/finger.ts';
import { Glass } from '../parts/Glass.tsx';
import { Handle } from '../parts/Handle.tsx';
import { Lights } from '../parts/Lights.tsx';
import { nudge } from '../parts/nudge.ts';
import { Pad } from '../parts/Pad.tsx';
import type { Spot } from '../room.ts';

/** Seconds of the sounds as they were recorded. */
const SOUND = { in: 2.8, out: 3.2 };
const BEADS = [0, 1, 2, 3, 4, 5, 6];
const PUFFS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** A paper lantern around the creature breathes. A hand on the glass breathes with it: light flows in, and out goes the Mist. */
export function BigBreaths({ round, clock, room }: ToysProps<Breaths, BreathInput>) {
  const { store } = round;
  const t = useText();
  const { calm } = useTheme();
  const stage = useStageApi();
  const { length, inward } = store.getState().game;
  const inhaling = useStore(store, ({ game }) => breathAt(game.time, game.length, game.inward).inhaling);
  const holding = useStore(store, ({ game }) => game.holding);
  const done = useStore(store, ({ game }) => game.done);
  const steps = useStore(store, ({ game }) => game.steps);
  const waits = useStore(store, ({ phase }) => phase === 'waits');

  const { middle } = room;
  const { pad, padSize, lights, small, large, tag, out } = useMemo(() => breathing(room), [room]);
  /** Letters and arrows grow on a tablet, too. */
  const more = Math.max(1, room.scale);

  const held = useSharedValue(0);
  const finger = useSharedValue<Spot>(pad);
  const right = useSharedValue(0);
  const idle = useSharedValue(0);

  useEffect(() => {
    if (calm) return;
    const breath = { duration: 1300, easing: Easing.inOut(Easing.quad) };
    idle.value = withRepeat(withSequence(withTiming(1, breath), withTiming(0, breath)), -1);
    return () => {
      idle.value = 0;
    };
  }, [calm, idle]);

  useEffect(() => {
    const sing = (into: boolean): void => {
      const seconds = into ? inward : length - inward;
      services.audio.play(into ? 'breath-in' : 'breath-out', { rate: (into ? SOUND.in : SOUND.out) / seconds });
    };
    return store.subscribe((now, before) => {
      if (now.phase !== 'plays') return;
      const is = breathAt(now.game.time, length, inward);
      const was = breathAt(before.game.time, length, inward);
      const begins = before.phase === 'waits';
      if (begins || is.inhaling !== was.inhaling) {
        sing(is.inhaling);
        if (!begins) nudge('soft');
      }
      const good = now.game.holding === is.inhaling;
      if (begins || good !== (before.game.holding === was.inhaling))
        right.value = withTiming(good ? 1 : 0, { duration: 300 });
      if (now.game.done.length > before.game.done.length && now.game.done.at(-1)) stage.cue({ cue: 'mistPuff' });
    });
  }, [store, stage, inward, length, right]);

  const hold = (down: boolean): void => {
    if (down) services.audio.unlock();
    round.touch({ down });
  };
  const sink = (down: boolean): void => {
    'worklet';
    held.value = withTiming(down ? 1 : 0, { duration: down ? 160 : 240 });
  };
  const gesture = useFinger(
    room,
    {
      down: (at) => {
        'worklet';
        finger.value = at;
        sink(true);
        scheduleOnRN(hold, true);
      },
      move: (at) => {
        'worklet';
        finger.value = at;
      },
      up: () => {
        'worklet';
        sink(false);
        scheduleOnRN(hold, false);
      },
    },
    { at: pad, size: padSize },
  );
  /** With a switch or a screen reader. Many who play like that see the pad very well. */
  const layOrLift = (): void => {
    sink(!holding);
    hold(!holding);
  };

  /** 0 = small, 1 = large. */
  const wide = (time: number): number => {
    'worklet';
    const { inhaling: into, way } = breathAt(time, length, inward);
    const eased = 0.5 - Math.cos(Math.PI * way) / 2;
    return into ? eased : 1 - eased;
  };
  const radius = (time: number): number => {
    'worklet';
    return small + (large - small) * wide(time) + (time === 0 ? idle.value * 5 : 0);
  };
  const globe = useAnimatedStyle(() => ({ transform: [{ scale: radius(clock.value) / large }] }));
  const glow = useAnimatedStyle(() => ({
    opacity: 0.25 + right.value * (0.35 + wide(clock.value) * 0.4),
    transform: [{ scale: radius(clock.value) / large }],
  }));
  const hangs = useAnimatedStyle(() => ({ transform: [{ translateY: middle.y + radius(clock.value) + out - tag }] }));
  const press = useDerivedValue<number>(() =>
    withTiming(breathAt(clock.value, length, inward).inhaling ? 1 : 0, { duration: 220 }),
  );

  // the whole paper of the drawing has the radius 100 of 128
  const lantern = (large * 2 * 128) / 100;
  const around = { left: middle.x - lantern / 2, top: middle.y - lantern / 2, width: lantern, height: lantern };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Animated.View style={[styles.glow, around, glow]} />
        {PUFFS.map((i) => (
          <Puff key={i} turn={i} at={middle} clock={clock} held={held} breath={{ length, inward, large, calm }} />
        ))}
        <Animated.View style={[styles.lantern, around, globe]}>
          <PaperLantern size={lantern} />
        </Animated.View>
        {BEADS.map((i) => (
          <Bead key={i} turn={i} finger={finger} held={held} right={right} to={middle} calm={calm} clock={clock} />
        ))}
        <Animated.View style={[styles.tagPlace, hangs]}>
          <View style={[styles.tag, { height: tag, paddingHorizontal: 14 * more }]}>
            <Icon name={inhaling ? 'sign-up' : 'sign-down'} size={20 * more} color={colours.honeyDeep} />
            <Ink value={colours.ink}>
              <Words
                kind="strong"
                lines={1}
                maxFontSizeMultiplier={WORD.grows}
                style={{ fontSize: WORD.letters * more, lineHeight: WORD.line * more }}
              >
                {t(inhaling ? 'games.big-breaths.in' : 'games.big-breaths.out')}
              </Words>
            </Ink>
          </View>
        </Animated.View>
      </View>
      <Lights
        at={pad}
        radius={lights.radius}
        lit={Array.from({ length: steps }, (_, i) => (done[i] ?? 0) > 0)}
        size={lights.size}
      />
      <Handle at={pad} size={padSize} label={t('games.big-breaths.pad')} held={holding} onPress={layOrLift} />
      <Pad at={pad} size={padSize} glow={held} down={held}>
        {waits ? null : <Glove press={press} size={padSize * 0.62} />}
      </Pad>
      <Coach round={round} room={room} gesture={{ kind: 'hold' }} at={pad} label={t('games.big-breaths.pad')} />
      <Glass room={room} gesture={gesture} />
    </View>
  );
}

/** The tip of the finger on the drawing, from its middle, as a share of its size. */
const TIP = { x: -0.13, y: -0.4 };

/** Shows all the time what the hand does now: it lies on the felt, or it is lifted. */
function Glove({ press, size }: { press: SharedValue<number>; size: number }) {
  const hand = useAnimatedStyle(() => ({
    transform: [
      { translateX: -TIP.x * size + (1 - press.value) * size * 0.1 },
      { translateY: -TIP.y * size + (press.value - 1) * size * 0.42 },
      { rotate: `${(1 - press.value) * 14 - 6}deg` },
      { scale: 1.06 - press.value * 0.1 },
    ],
  }));
  const ring = useAnimatedStyle(() => ({ opacity: press.value, transform: [{ scale: 0.5 + press.value * 0.5 }] }));
  return (
    <>
      <Animated.View style={[styles.ring, { width: size * 0.7, height: size * 0.7, borderRadius: size }, ring]} />
      <Animated.View style={hand}>
        <Icon name="pointing-hand" size={size} />
      </Animated.View>
    </>
  );
}

interface BeadProps {
  turn: number;
  finger: SharedValue<Spot>;
  held: SharedValue<number>;
  right: SharedValue<number>;
  to: Spot;
  calm: boolean;
  clock: SharedValue<number>;
}
/** Light flows from the hand into the lantern. */
function Bead({ turn, finger, held, right, to, calm, clock }: BeadProps) {
  const style = useAnimatedStyle(() => {
    const way = calm ? (turn + 0.5) / BEADS.length : (clock.value * 0.55 + turn / BEADS.length) % 1;
    const from = finger.value;
    const lean = Math.sin(way * Math.PI) * (turn % 2 ? 14 : -14);
    return {
      opacity: held.value * right.value * Math.sin(way * Math.PI),
      transform: [
        { translateX: from.x + (to.x - from.x) * way + lean - 9 },
        { translateY: from.y + (to.y - from.y) * way * 0.8 - 9 },
        { scale: 1.1 - way * 0.6 },
      ],
    };
  });
  return <Animated.View style={[styles.bead, style]} pointerEvents="none" />;
}

interface PuffProps {
  turn: number;
  at: Spot;
  clock: SharedValue<number>;
  held: SharedValue<number>;
  breath: { length: number; inward: number; large: number; calm: boolean };
}
/** The Mist that is breathed out. */
function Puff({ turn, at, clock, held, breath: { length, inward, large, calm } }: PuffProps) {
  const angle = (turn / PUFFS.length) * Math.PI * 2 + 0.4;
  const size = 34 + (turn % 3) * 12;
  const style = useAnimatedStyle(() => {
    const { inhaling, way } = breathAt(clock.value, length, inward);
    const out = inhaling ? 0 : Math.min(1, Math.max(0, way * 1.25 - (turn % 3) * 0.1));
    const far = large * (calm ? 0.98 : 0.82 + out * 0.5);
    return {
      opacity: (1 - held.value) * Math.sin(out * Math.PI) * 0.85,
      transform: [
        { translateX: at.x + Math.cos(angle) * far - size / 2 },
        { translateY: at.y + Math.sin(angle) * far - size / 2 - out * 16 },
        { scale: 0.6 + out * 0.8 },
      ],
    };
  });
  return <Animated.View style={[styles.puff, { width: size, height: size, borderRadius: size / 2 }, style]} />;
}

const styles = StyleSheet.create({
  lantern: { position: 'absolute' },
  glow: {
    position: 'absolute',
    borderRadius: 999,
    backgroundImage:
      'radial-gradient(circle, rgba(255,236,176,0) 20%, rgba(255,222,140,0.5) 42%, rgba(255,200,96,0.6) 53%, rgba(255,190,80,0) 70%)',
  },
  ring: {
    position: 'absolute',
    borderWidth: 4,
    borderColor: colours.honey,
    backgroundColor: 'rgba(255,214,120,0.4)',
  },
  tagPlace: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center' },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 14,
    borderWidth: WORD.edge,
    borderColor: '#a3590f',
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.toy,
  },
  bead: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#fff3cf',
    boxShadow: '0px 0px 12px 4px rgba(255,190,80,0.8)',
  },
  puff: {
    position: 'absolute',
    left: 0,
    top: 0,
    backgroundImage:
      'radial-gradient(circle, rgba(236,243,252,0.95) 0%, rgba(206,220,240,0.7) 50%, rgba(190,208,232,0) 72%)',
  },
});
