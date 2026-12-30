import type { AvatarLook } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { services } from '../../services/index.ts';
import { CoachMark, colours, Drawn, doubleTap, glide, KeeperMedallion, SHADOW, useTheme } from '../../ui/index.ts';
import type { Opening, Shake } from './gifts.ts';
import { STILL, shake } from './gifts.ts';
import { parcelArt } from './parcel-art.ts';

export interface ParcelProps {
  /** null: whoever has sent it is not on the list that this phone knows. */
  from: AvatarLook | null;
  state: Opening;
  size: number;
  /** One sentence for screen readers: from whom, and what to do. */
  label: string;
  /** A hand shows how it is done. */
  hint: boolean;
  onShake(): void;
  /** What comes out of it. The tag stays in front, so that everybody still sees from whom it is. */
  children?: React.ReactNode;
}

/** Turns of direction that make one shake. */
const TURNS = 2;
/** The parcel follows the finger, but it is heavy, and never leaves the page. */
const FOLLOWS = 0.72;
const FURTHEST = 84;

/** A parcel with a tag on it. A finger pulls it to and fro, a touch gives it a push. */
export function Parcel({ from, state, size, label, hint, onShake, children }: ParcelProps) {
  const { calm } = useTheme();
  const x = useSharedValue(0);
  const hand = useSharedValue<Shake>(STILL);
  const open = state === 'open';

  /** For whoever only touches it, and for the button. */
  const push = (): void => {
    if (!calm)
      x.value = withSequence(
        withTiming(-24, { duration: 70 }),
        withTiming(26, { duration: 100 }),
        withTiming(-18, { duration: 90 }),
        glide(0, calm, 'sway'),
      );
    onShake();
  };
  const tick = (): void => services.haptics.play('tick');
  const pull = usePanGesture({
    enabled: !open,
    // from the first point on: a page that scrolls would take the finger away
    minDistance: 0,
    onBegin: () => {
      'worklet';
      hand.value = STILL;
    },
    onUpdate: (event) => {
      'worklet';
      x.value = Math.max(-FURTHEST, Math.min(FURTHEST, event.translationX * FOLLOWS));
      const before = hand.value.turns;
      const now = shake(hand.value, event.translationX);
      if (now.turns < TURNS) hand.value = now;
      else {
        hand.value = { ...now, turns: 0 };
        scheduleOnRN(onShake);
      }
      if (now.turns !== before) scheduleOnRN(tick);
    },
    onFinalize: () => {
      'worklet';
      // it has not been pulled anywhere: that was a touch
      if (hand.value.way === 0) scheduleOnRN(push);
      else x.value = glide(0, calm, 'sway');
    },
  });

  const box = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { rotate: `${x.value * 0.13}deg` }],
  }));
  return (
    <View style={{ width: size, height: size }}>
      <GestureDetector gesture={pull}>
        <Animated.View
          accessible={!open}
          accessibilityRole="button"
          accessibilityLabel={label}
          {...doubleTap(push)}
          collapsable={false}
          pointerEvents={open ? 'none' : 'auto'}
          style={[StyleSheet.absoluteFill, box]}
          testID="parcel"
        >
          <Paper colour={(from ?? DEFAULT_AVATAR).color} state={state} size={size} />
        </Animated.View>
      </GestureDetector>
      {children}
      {from ? <Label avatar={from} size={size} swing={x} open={open} /> : null}
      {/* never on the words below: they say the same */}
      {hint ? (
        <CoachMark
          gesture={{ kind: 'rub', width: size * 0.6 }}
          at={{ x: size / 2, y: size * 0.52 }}
          size={Math.min(92, Math.round(size * 0.44))}
        />
      ) : null}
    </View>
  );
}

/** The paper itself. The bow comes off with the first shake, the rest falls away when it opens. */
function Paper({ colour, state, size }: { colour: string; state: Opening; size: number }) {
  const { calm } = useTheme();
  const art = useMemo(() => parcelArt(colour), [colour]);
  const loose = state !== 'closed';
  const open = state === 'open';

  const untied = useSharedValue(loose ? 1 : 0);
  useEffect(() => {
    untied.value = calm
      ? glide(loose ? 1 : 0, calm)
      : withTiming(loose ? 1 : 0, { duration: 520, easing: Easing.out(Easing.cubic) });
  }, [loose, calm, untied]);
  const fallen = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    fallen.value = withTiming(open ? 1 : 0, { duration: calm ? 240 : 620, easing: Easing.out(Easing.quad) });
  }, [open, calm, fallen]);
  /** The answer of the server is not there yet: it rustles, so that nobody thinks it is stuck. */
  const rustle = useSharedValue(0);
  const waits = state === 'wait' && !calm;
  useEffect(() => {
    if (!waits) return;
    rustle.value = withRepeat(
      withSequence(withTiming(1, { duration: 90 }), withTiming(-1, { duration: 120 }), withTiming(0, { duration: 90 })),
      -1,
    );
    return () => {
      rustle.value = withTiming(0, { duration: 80 });
    };
  }, [waits, rustle]);

  const all = useAnimatedStyle(() => ({ transform: [{ rotate: `${rustle.value * 2.4}deg` }] }));
  // the bow jumps up, turns over and comes to rest beside the parcel
  const bow = useAnimatedStyle(() => {
    const t = untied.value;
    return {
      opacity: 1 - fallen.value,
      transform: calm
        ? [{ translateX: 0 }, { translateY: size * 0.02 * t }, { rotate: `${8 * t}deg` }, { scale: 1 - 0.08 * t }]
        : [
            { translateX: size * 0.4 * t },
            // on the ground beside it, never on the words below
            { translateY: size * (0.45 * t * t - 0.75 * t * (1 - t)) },
            { rotate: `${380 * t}deg` },
            { scale: 1 - 0.28 * t },
          ],
    };
  });
  const lid = useAnimatedStyle(() => {
    const t = fallen.value;
    // a little gap says that it can come off now
    const lifted = untied.value * (1 - t);
    return {
      opacity: interpolate(t, [0, 0.55, 1], [1, 1, 0]),
      transform: calm
        ? [{ translateX: 0 }, { translateY: -2 * lifted }, { rotate: '0deg' }]
        : [
            { translateX: size * 0.34 * t },
            { translateY: -size * (0.035 * lifted + 0.62 * t) },
            { rotate: `${4 * lifted + 62 * t}deg` },
          ],
    };
  });
  const distance = calm ? 0 : size;
  const body = useAnimatedStyle(() => ({ opacity: fallen.value > 0 ? 0 : 1 }));
  const left = useAnimatedStyle(() => fallAside(-1, fallen.value, distance));
  const right = useAnimatedStyle(() => fallAside(1, fallen.value, distance));
  const inside = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, fallen.value * 2.4) }));
  const shade = useAnimatedStyle(() => ({ opacity: 1 - fallen.value }));

  const piece = (drawing: (typeof art)[keyof typeof art], style: object) => (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Drawn drawing={drawing} size={size} />
    </Animated.View>
  );
  return (
    <Animated.View style={[StyleSheet.absoluteFill, all]} aria-hidden>
      <Animated.View
        style={[styles.shade, { left: size * 0.1, right: size * 0.1, bottom: size * 0.015, height: size * 0.1 }, shade]}
      />
      {piece(art.inside, inside)}
      {piece(art.left, left)}
      {piece(art.right, right)}
      {piece(art.body, body)}
      {piece(art.lid, lid)}
      {piece(art.bow, bow)}
    </Animated.View>
  );
}

/**
 * One half of the paper on its way. The shared value has to be read in the style itself: one that is hidden in a helper
 * is not watched, and the paper would hang in the air.
 */
function fallAside(way: -1 | 1, t: number, distance: number) {
  'worklet';
  return {
    opacity: interpolate(t, [0, 0.4, 1], [1, 1, 0]),
    transform: [
      { translateX: way * distance * 0.42 * t },
      { translateY: distance * 0.16 * t },
      { rotate: `${distance ? way * 74 * t : 0}deg` },
    ],
  };
}

/** Whose face is on it says from whom it is. It hangs on a thread and stays when the paper has gone. */
function Label({
  avatar,
  size,
  swing,
  open,
}: {
  avatar: AvatarLook;
  size: number;
  swing: ReturnType<typeof useSharedValue<number>>;
  open: boolean;
}) {
  const { calm } = useTheme();
  const face = Math.round(size * 0.34);
  /** It makes room for the picture: whoever cannot read has only that, and half of it would lie below the face. */
  const aside = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    aside.value = glide(open ? 1 : 0, calm, 'settle');
  }, [open, calm, aside]);
  const hanging = useAnimatedStyle(() => ({
    transform: [{ translateX: swing.value + aside.value * face * 0.5 }, { rotate: `${6 - swing.value * 0.3}deg` }],
  }));
  return (
    <Animated.View
      style={[
        styles.label,
        { right: -face * 0.26, top: size * 0.12, width: face + 14, height: face + 14, borderRadius: (face + 14) / 2 },
        hanging,
      ]}
      aria-hidden
    >
      <KeeperMedallion avatar={avatar} size={face} label="" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shade: {
    position: 'absolute',
    borderRadius: 999,
    backgroundImage: 'radial-gradient(ellipse, rgba(74,42,18,0.34) 0%, rgba(74,42,18,0) 70%)',
  },
  label: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    transformOrigin: 'left top',
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.toy,
    pointerEvents: 'none',
  },
});
