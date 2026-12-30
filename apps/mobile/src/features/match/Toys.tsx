import type { ElementId } from '@game/core';
import { BALANCE, charmEffect } from '@game/core';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import type { IconName } from '../../ui/index.ts';
import {
  alpha,
  colours,
  glide,
  Icon,
  Portrait,
  ROUND,
  SHADOW,
  Toy,
  toyColour,
  useText,
  useTheme,
  vinyl,
  Words,
} from '../../ui/index.ts';
import { Sparks } from './Plates.tsx';
import type { Friend } from './people.ts';
import { SIGN } from './people.ts';

const SLOW = { duration: 400 };

interface Hopping {
  /** Hops once: this is what Wick would take. */
  hops?: boolean;
  /** Its light breathes. */
  shines?: boolean;
  round: number;
  children: React.ReactNode;
}
function Hop({ hops = false, shines = false, round, children }: Hopping) {
  const { calm } = useTheme();
  const up = useSharedValue(0);
  const light = useSharedValue(0);
  useEffect(() => {
    if (!hops) return;
    // calm motion does not jump: the toy only comes up and stays there for a while
    up.value = calm
      ? withSequence(withTiming(0.5, SLOW), withDelay(1_600, withTiming(0, SLOW)))
      : withSequence(withTiming(1, { duration: 170 }), glide(0, false, 'pop'));
  }, [hops, calm, up]);
  useEffect(() => {
    if (!shines) {
      light.value = withTiming(0, { duration: 200 });
      return;
    }
    light.value = calm
      ? withTiming(1, { duration: 400 })
      : withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.55, { duration: 800 })), -1, true);
    return () => {
      light.value = 0;
    };
  }, [shines, calm, light]);
  const move = useAnimatedStyle(() => ({
    transform: [{ translateY: -20 * up.value }, { scale: 1 + up.value * 0.05 }],
  }));
  const shine = useAnimatedStyle(() => ({ opacity: light.value }));
  return (
    <Animated.View style={move}>
      <Animated.View style={[styles.shine, { borderRadius: round + 5 }, shine]} pointerEvents="none" />
      {children}
    </Animated.View>
  );
}

interface ToyOf {
  size: number;
  /** Something is still being shown. */
  waits: boolean;
  hops?: boolean;
  /** Left out: it is only shown, for example inside the ring. */
  onPress?: () => void;
}

/** The big one. */
export function CheerToy({ size, waits, hops = false, onPress }: ToyOf) {
  const t = useText();
  const { accent } = useTheme();
  const word = t('match.play.cheer');
  return (
    <Hop hops={hops} round={size / 2}>
      <Toy
        label={word}
        colour={accent}
        round={size / 2}
        thick={9}
        disabled={waits || !onPress}
        onPress={onPress}
        style={[{ width: size, height: size }, styles.seen, waits && styles.waits]}
        testID="match-cheer"
      >
        <Icon name="stage-match" size={Math.round(size * 0.5)} />
        <Words kind="button" lines={1} maxFontSizeMultiplier={size < 100 ? 1 : 1.15} style={styles.under}>
          {word}
        </Words>
      </Toy>
    </Hop>
  );
}

/** One beside it: a picture and its word. */
export function SideToy({
  icon,
  label,
  said,
  size,
  waits,
  hops = false,
  shines = false,
  disabled = false,
  colour,
  round = ROUND.large,
  onPress,
  testID,
}: ToyOf & {
  icon: IconName;
  label: string;
  /** More for the ear. */
  said?: string;
  shines?: boolean;
  disabled?: boolean;
  colour?: string;
  round?: number;
  testID?: string;
}) {
  const { accent } = useTheme();
  return (
    <Hop hops={hops} shines={shines} round={round}>
      <Toy
        label={said ?? label}
        colour={colour ? vinyl(colour) : toyColour('secondary', accent)}
        round={round}
        thick={7}
        disabled={waits || disabled || !onPress}
        onPress={onPress}
        style={[{ width: size, height: size }, styles.seen, disabled ? styles.asleep : waits && styles.waits]}
        testID={testID}
      >
        <Icon name={icon} size={Math.round(size * 0.5)} />
        <Words kind="label" lines={1} maxFontSizeMultiplier={1.1} style={styles.under}>
          {label}
        </Words>
      </Toy>
    </Hop>
  );
}

const NEED = BALANCE.match.sparkleForSpecial;
/** Three cheers fill it, then it glows. */
export function SpecialToy({ sparks, ready, ...rest }: ToyOf & { sparks: number; ready: boolean }) {
  const t = useText();
  const word = t('match.play.special');
  /** In the ring it is round like everything that a ring closes around. */
  const inside = !rest.onPress;
  return (
    <View>
      <SideToy
        {...rest}
        icon="glow-up"
        label={word}
        said={ready ? word : t('match.play.sparks', { have: sparks, need: NEED })}
        shines={ready && !rest.waits && !inside}
        disabled={!ready}
        {...(ready ? { colour: colours.honey } : {})}
        round={inside ? rest.size / 2 : ROUND.large}
        testID="match-special"
      />
      {inside ? null : (
        <View style={styles.sparks} pointerEvents="none">
          <Sparks have={sparks} need={NEED} size={22} />
        </View>
      )}
    </View>
  );
}

/** Somebody who waits on a cushion. */
export function FriendToy({
  friend,
  guest,
  rests,
  size,
  hops = false,
  onPress,
}: {
  friend: Friend;
  guest: ElementId;
  rests: boolean;
  size: number;
  hops?: boolean;
  onPress(): void;
}) {
  const t = useText();
  const { accent } = useTheme();
  const effect = charmEffect(friend.species.element, guest);
  const sign = SIGN[effect];
  const said = [
    friend.name,
    rests ? t('match.say.pause', { name: friend.name }) : effect === 'plain' ? null : t(`match.play.${effect}`),
  ];
  return (
    <Hop hops={hops} round={ROUND.large}>
      <Toy
        label={said.filter(Boolean).join('. ')}
        colour={toyColour('secondary', accent)}
        round={ROUND.large}
        thick={7}
        disabled={rests}
        onPress={onPress}
        style={{ width: size, height: size + 14 }}
        testID={`match-friend-${friend.species.id}`}
      >
        <Portrait
          species={friend.species}
          size={Math.round(size * 0.62)}
          prismatic={friend.prismatic}
          style={styles.face}
        />
        <Words
          kind="label"
          lines={1}
          align="center"
          maxFontSizeMultiplier={1}
          // "Despertarde": eleven letters on the smallest toy. A little narrower instead of three dots
          style={[
            styles.under,
            { maxWidth: size - 6 },
            friend.name.length > 10 && { letterSpacing: -0.6, fontSize: 13 },
          ]}
        >
          {friend.name}
        </Words>
      </Toy>
      {rests || sign ? (
        <View style={styles.sign} pointerEvents="none" aria-hidden>
          <Icon name={rests ? 'moon' : sign!} size={26} />
        </View>
      ) : null}
    </Hop>
  );
}

/** What is left in the basket: a snack is seen as often as it is there. */
export function SnackToy({
  size,
  left,
  name,
  can,
  hops = false,
  onPress,
}: {
  size: number;
  left: number;
  name: string;
  can: boolean;
  hops?: boolean;
  onPress(): void;
}) {
  const t = useText();
  const { accent } = useTheme();
  const word = t('match.play.snack');
  return (
    <Hop hops={hops} round={ROUND.large}>
      <Toy
        label={t('match.play.snackLeft', { name, count: left })}
        colour={toyColour('secondary', accent)}
        round={ROUND.large}
        thick={7}
        disabled={!can}
        onPress={onPress}
        style={{ width: size, height: size + 14 }}
        testID="match-snack"
      >
        <View style={styles.basket}>
          {Array.from({ length: BALANCE.match.snacks }, (_, i) => (
            <View key={i} style={i < left ? null : styles.eaten}>
              <Icon name="emote-snack" size={Math.round(size * 0.42)} />
            </View>
          ))}
        </View>
        <Words kind="label" lines={1} maxFontSizeMultiplier={1} style={styles.under}>
          {word}
        </Words>
      </Toy>
    </Hop>
  );
}

const styles = StyleSheet.create({
  under: { marginTop: -1 },
  // Toy fades whatever cannot be touched. Here most of it only waits for a moment, and stays to be seen
  seen: { opacity: 1 },
  waits: { opacity: 0.72 },
  asleep: { opacity: 0.8 },
  face: { gap: 0 },
  sparks: { position: 'absolute', left: 0, right: 0, top: -13 },
  basket: { flexDirection: 'row', gap: -4 },
  eaten: { opacity: 0.25 },
  sign: {
    position: 'absolute',
    right: -8,
    top: -10,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.toy,
  },
  shine: {
    position: 'absolute',
    top: -5,
    right: -5,
    bottom: -5,
    left: -5,
    backgroundColor: colours.honey,
    boxShadow: `0px 0px 0px 4px ${colours.paperLight}, 0px 0px 20px 12px ${alpha(colours.honey, 0.9)}`,
  },
});
