/** The two rugs on a phone without the 3D picture: our friend in front on the left, the guest at the back on the right. */
import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
  Easing,
  FadeIn,
  FadeInRight,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { alpha, colours, ELEMENT_COLOURS, glide, Icon, mix, Portrait, useTheme } from '../../ui/index.ts';
import type { View as Sight } from './beats.ts';
import { guestKey, TRAVEL_MS } from './beats.ts';
import type { Friend } from './people.ts';
import type { Cheer, useDuo } from './use-duo.ts';
import { BREATH_MS } from './use-duo.ts';

export interface DuoProps {
  team: readonly Friend[];
  guests: ReadonlyArray<Friend['species']>;
  view: Sight;
  moves: ReturnType<typeof useDuo>;
  /** What is free between the plates and the toys, in points from the top of the screen. */
  top: number;
  bottom: number;
}
interface Spot {
  x: number;
  y: number;
  size: number;
}
const WIDEST = 660;
const HIGHEST = 620;
const RINGS = [0, 1, 2];

export function Duo({ team, guests, view, moves, top, bottom }: DuoProps) {
  const { width } = useWindowDimensions();
  // on a tablet they do not stand miles apart, and no phone has room to waste
  const high = Math.min(HIGHEST, Math.max(80, bottom - top));
  const upper = top + Math.max(0, bottom - top - high) * 0.6;
  const wide = Math.min(width, WIDEST);
  const left = (width - wide) / 2;
  const size = Math.min(250, high * 0.54, wide * 0.44);
  // what is said comes in below the feet, as soon as there is room for it
  const words = Math.min(34, Math.max(14, high - size * 1.86));
  const own: Spot = { x: left + wide * 0.31, y: upper + high - size * 0.62 - words, size };
  const foe: Spot = { x: left + wide * 0.72, y: upper + size * 0.86 * 0.6, size: size * 0.86 };
  const friend = team[view.active];
  const guest = guests[view.foe];
  const { accent, realm } = useTheme();
  const waiting = team.filter((_, i) => i !== view.active);
  // three of them are the friends of a whole table: they stay clear of the guest
  const beside = (foe.x - foe.size / 2 - left - wide * 0.04) / (waiting.length * 1.12);
  const small = waiting.length > 2 ? Math.min(size * 0.4, beside) : size * 0.4;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden testID="match-duo">
      <Rug at={foe} colour={mix(realm.sky[0], '#ffffff', 0.35)} />
      <Rug at={own} colour={accent.face} />
      {waiting.map((one, i) => (
        <Animated.View
          key={one.uid}
          entering={FadeIn.duration(300)}
          style={[
            styles.at,
            { left: left + wide * 0.04 + i * small * 1.12, top: own.y - size * 0.62 - small, width: small },
          ]}
        >
          <Waits friend={one} size={small} naps={view.resting.includes(one.uid)} glad={moves.glad[one.uid] ?? 0} />
        </Animated.View>
      ))}
      {guest ? (
        <Somebody
          key={guestKey(view.foe)}
          species={guest}
          at={foe}
          hop={moves.hop.foe}
          push={moves.push.foe}
          to={1}
          leaves={moves.leaves === guestKey(view.foe)}
          sits={view.resting.includes(guestKey(view.foe)) ? 'heart' : null}
        />
      ) : null}
      {friend ? (
        <Somebody
          key={friend.uid}
          species={friend.species}
          prismatic={friend.prismatic}
          at={own}
          hop={moves.hop.own}
          push={moves.push.own}
          spin={moves.spin}
          to={-1}
          sits={view.resting.includes(friend.uid) ? 'moon' : null}
        />
      ) : null}
      {moves.cheer ? (
        <Wave
          key={moves.cheer.id}
          cheer={moves.cheer}
          from={moves.cheer.side === 'own' ? own : foe}
          to={moves.cheer.side === 'own' ? foe : own}
        />
      ) : null}
    </View>
  );
}

/** Somebody who watches from behind, and hops when it was lovely. */
function Waits({ friend, size, naps, glad }: { friend: Friend; size: number; naps: boolean; glad: number }) {
  const { calm } = useTheme();
  const up = useSharedValue(0);
  // whoever comes back from the rug does not hop for something that was long ago
  const seen = useRef(glad);
  useEffect(() => {
    if (glad === seen.current) return;
    seen.current = glad;
    if (calm) return;
    up.value = withRepeat(
      withSequence(withTiming(size * 0.24, { duration: 140 }), withSpring(0, { damping: 11, stiffness: 300 })),
      2,
    );
  }, [glad, calm, size, up]);
  const hops = useAnimatedStyle(() => ({ transform: [{ translateY: -up.value }] }));
  return (
    <Animated.View style={hops}>
      <Portrait species={friend.species} size={size} prismatic={friend.prismatic} />
      {naps ? <Icon name="moon" size={size * 0.5} style={styles.nap} /> : null}
    </Animated.View>
  );
}

const Rug = ({ at, colour }: { at: Spot; colour: string }) => (
  <View
    style={[
      styles.at,
      styles.rug,
      {
        left: at.x - at.size * 0.62,
        top: at.y + at.size * 0.26,
        width: at.size * 1.24,
        height: at.size * 0.42,
        borderRadius: at.size,
        backgroundColor: mix(colour, colours.paperLight, 0.18),
      },
    ]}
  >
    <View style={[styles.seam, { borderRadius: at.size }]} />
  </View>
);

interface SomebodyProps {
  species: Friend['species'];
  prismatic?: boolean;
  at: Spot;
  hop: SharedValue<number>;
  push: SharedValue<number>;
  spin?: SharedValue<number>;
  /** Which way a cheer pushes: 1 = to the right. */
  to: 1 | -1;
  leaves?: boolean;
  /** Has sat down, and why. */
  sits: 'heart' | 'moon' | null;
}
function Somebody({ species, prismatic = false, at, hop, push, spin, to, leaves = false, sits }: SomebodyProps) {
  const { calm } = useTheme();
  const { width } = useWindowDimensions();
  const away = useSharedValue(0);
  const down = useSharedValue(0);
  useEffect(() => {
    away.value = withTiming(leaves ? 1 : 0, { duration: 1_250, easing: Easing.in(Easing.quad) });
  }, [leaves, away]);
  useEffect(() => {
    down.value = glide(sits ? 1 : 0, calm, 'settle');
  }, [sits, calm, down]);
  const { size } = at;
  const move = useAnimatedStyle(() => ({
    opacity: 1 - away.value * away.value,
    transform: [
      { translateX: to * push.value * 16 + away.value * width * 0.4 },
      { translateY: -hop.value + down.value * size * 0.08 },
      { rotate: `${to * push.value * 11 + (spin?.value ?? 0) * 360 + down.value * to * 5}deg` },
      { scaleY: 1 - down.value * 0.05 },
    ],
  }));
  return (
    <Animated.View
      entering={to === 1 && !calm ? FadeInRight.duration(620) : FadeIn.duration(320)}
      style={[styles.at, { left: at.x - size / 2, top: at.y - size / 2, width: size, height: size }]}
    >
      <Animated.View style={move}>
        <Portrait species={species} size={size} prismatic={prismatic} />
        {sits ? (
          <Animated.View entering={FadeIn.duration(260)} style={styles.sits}>
            <Icon name={sits} size={Math.max(34, size * 0.3)} />
          </Animated.View>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

/** Rings of light with the element in the middle travel from one rug to the other. */
function Wave({ cheer, from, to }: { cheer: Cheer; from: Spot; to: Spot }) {
  const way = useSharedValue(0);
  useEffect(() => {
    way.value = withDelay(
      BREATH_MS,
      // also in calm motion: it is the only thing that shows who cheers for whom
      withTiming(1.5, { duration: (TRAVEL_MS - BREATH_MS) * 1.5, easing: Easing.linear }),
    );
  }, [way]);
  const { main } = ELEMENT_COLOURS[cheer.element];
  const big = 54 + 70 * cheer.power;
  return RINGS.map((ring) => (
    <Ring key={ring} way={way} late={ring * 0.17} from={from} to={to} size={big} colour={main}>
      {ring === 0 ? <Icon name={`element-${cheer.element}`} size={big * 0.56} /> : null}
    </Ring>
  ));
}
function Ring({
  way,
  late,
  from,
  to,
  size,
  colour,
  children,
}: {
  way: SharedValue<number>;
  late: number;
  from: Spot;
  to: Spot;
  size: number;
  colour: string;
  children: React.ReactNode;
}) {
  const fly = useAnimatedStyle(() => {
    const at = way.value - late;
    const share = Math.min(1, Math.max(0, at));
    return {
      opacity: interpolate(at, [0, 0.12, 0.9, 1.12], [0, 1, 1, 0], 'clamp'),
      transform: [
        { translateX: from.x + (to.x - from.x) * share - size / 2 },
        // a little arc, so that it does not fly like a ball
        { translateY: from.y + (to.y - from.y) * share - Math.sin(share * Math.PI) * 26 - size / 2 },
        { scale: 0.45 + 0.65 * share },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.at,
        styles.ring,
        {
          left: 0,
          top: 0,
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: colour,
          backgroundColor: alpha(colours.paperLight, late ? 0.12 : 0.62),
        },
        fly,
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  at: { position: 'absolute' },
  rug: { borderWidth: 4, borderColor: colours.paperLight, boxShadow: '0px 8px 18px rgba(74,42,18,0.28)' },
  seam: {
    position: 'absolute',
    top: 5,
    right: 5,
    bottom: 5,
    left: 5,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,253,246,0.7)',
  },
  nap: { position: 'absolute', right: -4, top: -4 },
  sits: { position: 'absolute', right: -2, top: -6 },
  ring: {
    borderWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `0px 0px 16px 2px ${colours.paperLight}`,
  },
});
