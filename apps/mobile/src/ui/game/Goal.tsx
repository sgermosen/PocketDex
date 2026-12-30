/** Goals and rewards as pictures, so that a child who cannot read knows what to do and what it gets. */
import type { GameContent, Grant, Objective } from '@game/core';
import { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon } from '../icons/Icon.tsx';
import { useCrowded } from '../text/crowded.ts';
import { inSentences } from '../text/sentences.ts';
import { useText } from '../text/useText.ts';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import type { Vinyl } from '../theme/colours.ts';
import { colours, vinyl } from '../theme/colours.ts';
import { useLetterSize } from '../theme/far.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW, SPACE } from '../theme/tokens.ts';
import { TYPE } from '../theme/type.ts';
import type { Met } from './goal.ts';
import { pictureOf, progressOf, rewardOf, sentenceOf } from './goal.ts';
import { Portrait } from './Portrait.tsx';
import { ProgressRibbon } from './ProgressRibbon.tsx';

/** More pieces than this cannot be seen at one glance: they become a ribbon. */
const COUNTABLE = 6;
/** What is done shines like the lantern. The colour of the globe may be red, and a red cross would look like a mistake. */
const SEWN = vinyl(colours.honey);
const REACHED = vinyl(colours.good);

export interface GoalPatchProps {
  goal: Objective;
  content: GameContent;
  size?: number;
  /** Reached: wears a check. */
  met?: boolean;
  /** Paper instead of felt. */
  quiet?: boolean;
  /** Its reward waits: it glows and swings like a small bell. */
  ringing?: boolean;
}

/** The picture of a goal on a round patch. Decoration for screen readers: the words stand beside it. */
export function GoalPatch({ goal, content, size = 64, met = false, quiet = false, ringing = false }: GoalPatchProps) {
  const { realm } = useTheme();
  const { icon, about, speciesId } = pictureOf(goal, content);
  const species = speciesId ? content.speciesById.get(speciesId) : undefined;
  // whom to help is the big picture, what to do moves into the corner
  const small = about ?? (species ? icon : undefined);
  const corner = Math.round(size * 0.36);
  return (
    <Bell size={size} ringing={ringing}>
      {species ? (
        <Portrait species={species} size={size} />
      ) : (
        <View
          style={[
            styles.patch,
            {
              borderRadius: size / 2,
              backgroundColor: quiet ? colours.paperLight : mix(realm.accent, colours.paperLight, 0.76),
              borderColor: quiet ? colours.stitch : mix(realm.accent, colours.paper, 0.35),
            },
          ]}
        >
          <Icon name={icon} size={Math.round(size * 0.74)} />
        </View>
      )}
      {small ? (
        <View style={[styles.corner, styles.about, { width: corner + 6, height: corner + 6, borderRadius: corner }]}>
          <Icon name={small} size={corner} />
        </View>
      ) : null}
      {met ? (
        <View style={[styles.corner, styles.check, { width: corner + 4, height: corner + 4, borderRadius: corner }]}>
          <Icon name="sign-check" size={Math.round(corner * 0.62)} color={colours.cream} />
        </View>
      ) : null}
    </Bell>
  );
}

/** A small bell is quiet for as long as nobody minds, and never stops for good. */
const REST_MS = 3_200;

function Bell({ size, ringing, children }: { size: number; ringing: boolean; children: React.ReactNode }) {
  const { calm } = useTheme();
  const swing = useSharedValue(0);
  const swings = ringing && !calm;
  useEffect(() => {
    if (!swings) return;
    swing.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 110 }),
        withTiming(-0.8, { duration: 190 }),
        withTiming(0.5, { duration: 180 }),
        withTiming(-0.25, { duration: 170 }),
        withTiming(0, { duration: 150 }),
        withDelay(REST_MS, withTiming(0, { duration: 0 })),
      ),
      -1,
    );
    return () => {
      swing.value = 0;
    };
  }, [swings, swing]);
  const hanging = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value * 15}deg` }] }));
  return (
    <View style={{ width: size, height: size }} aria-hidden>
      {ringing ? <View style={styles.glow} /> : null}
      <Animated.View style={[styles.hanging, hanging]}>{children}</Animated.View>
    </View>
  );
}

export interface GoalRowProps {
  goal: Objective;
  /** What is done, straight from the rules. */
  have: number;
  content: GameContent;
  /** For bonus goals: smaller, on paper instead of felt. */
  quiet?: boolean;
  /** A quest has a name of its own. */
  title?: string;
  /** Own words instead of the sentence for this kind of goal. */
  words?: string;
  ringing?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** One goal: its picture, what there is to do, and how far it is. */
export function GoalRow({ goal, have, content, quiet = false, title, words, ringing = false, style }: GoalRowProps) {
  const t = useText();
  const { met, share, done, text } = progressOf(goal, have, t);
  const { need, metres } = pictureOf(goal, content);
  const sentence = words ?? sentenceOf(goal, content, t);
  const crowded = useCrowded();
  return (
    <View
      style={[styles.row, crowded && styles.close, style]}
      accessible
      accessibilityRole="text"
      accessibilityLabel={inSentences([title, sentence, text, met ? t('common.button.done') : undefined])}
    >
      <GoalPatch
        goal={goal}
        content={content}
        met={met}
        quiet={quiet}
        ringing={ringing}
        size={quiet || crowded ? 48 : 64}
      />
      <View style={styles.words}>
        {title ? <Words kind="heading">{title}</Words> : null}
        <Words kind={title ? 'body' : quiet ? 'label' : 'strong'} color={title ? 'soft' : 'ink'}>
          {sentence}
        </Words>
        {metres || need > COUNTABLE ? (
          <>
            <ProgressRibbon
              value={share}
              label={text}
              colour={met ? colours.good : colours.honey}
              height={quiet ? 14 : 18}
            />
            <Words kind="label" color="soft">
              {text}
            </Words>
          </>
        ) : (
          <Pieces done={done} need={need} size={quiet ? 20 : 24} paint={met ? REACHED : SEWN} />
        )}
      </View>
    </View>
  );
}

/** One hole for each wanted thing. Whatever is done has a felt dot sewn on: nobody has to read a number. */
const Pieces = ({ done, need, ...look }: { done: number; need: number; size: number; paint: Vinyl }) => (
  <View style={styles.pieces}>
    {Array.from({ length: need }, (_, i) => (
      <Piece key={i} sewn={i < done} {...look} />
    ))}
  </View>
);

function Piece({ sewn, size, paint }: { sewn: boolean; size: number; paint: Vinyl }) {
  const { calm } = useTheme();
  const there = useSharedValue(sewn ? 1 : 0);
  useEffect(() => {
    there.value = glide(sewn ? 1 : 0, calm, 'pop');
  }, [sewn, calm, there]);
  const dot = useAnimatedStyle(() => ({
    opacity: Math.min(1, there.value * 2),
    transform: [{ scale: 0.4 + there.value * 0.6 }],
  }));
  return (
    <View style={[styles.hole, { width: size, height: size, borderRadius: size / 2 }]}>
      <Animated.View style={[styles.dot, dot]}>
        <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
          <Circle cx={12} cy={12} r={10.8} fill={paint.face} stroke={paint.rim} strokeWidth={1.8} />
          <Circle cx={12} cy={12} r={7.4} fill="none" stroke={paint.light} strokeWidth={1.4} />
          <Path d="M9 9L15 15M15 9L9 15" stroke={paint.rim} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

export interface RewardsProps {
  grants: readonly Grant[];
  content: GameContent;
  /** Height of one picture. */
  size?: number;
  /** Writes the name below every picture. */
  named?: boolean;
  /** Whoever was not met stays a shape. Without it everybody is shown. */
  met?: Met;
  style?: StyleProp<ViewStyle>;
}

/** What there is to get, as a row of pictures. */
export function Rewards({ grants, content, size = 40, named = false, met = () => true, style }: RewardsProps) {
  const t = useText();
  const letters = Math.min(useLetterSize(), TYPE.label.grow);
  return (
    <View style={[styles.rewards, style]}>
      {grants.map((grant, i) => {
        const { icon, speciesId, amount, label } = rewardOf(grant, content, t, met);
        const species = speciesId ? content.speciesById.get(speciesId) : undefined;
        return (
          <View key={i} style={styles.reward} accessible accessibilityRole="image" accessibilityLabel={label}>
            {species ? (
              <Portrait species={species} size={Math.round(size * 1.5)} look={met(species.id) ? 'friend' : 'shape'} />
            ) : (
              <View style={[styles.gift, { minHeight: size + 12, borderRadius: size / 2 + 6 }]}>
                <Icon name={icon} size={size} />
                {amount > 1 && !named ? (
                  <Words kind={size < 40 ? 'label' : 'number'} lines={1} style={styles.amount}>
                    {t.number(amount)}
                  </Words>
                ) : null}
              </View>
            )}
            {named ? (
              <Words kind="label" align="center" style={{ maxWidth: (size + 56) * letters }}>
                {label}
              </Words>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  hanging: { flex: 1, transformOrigin: 'top' },
  glow: {
    position: 'absolute',
    top: '-22%',
    right: '-22%',
    bottom: '-22%',
    left: '-22%',
    borderRadius: 999,
    backgroundImage:
      'radial-gradient(circle, rgba(255,191,58,0.95) 0%, rgba(255,191,58,0.6) 58%, rgba(255,191,58,0) 71%)',
  },
  patch: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderStyle: 'dashed' },
  corner: { position: 'absolute', right: -4, alignItems: 'center', justifyContent: 'center' },
  about: { bottom: -4, backgroundColor: colours.paperLight, borderWidth: 2, borderColor: colours.paperEdge },
  check: { top: -4, backgroundColor: colours.good, borderWidth: 2, borderColor: colours.paperLight },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  close: { gap: SPACE.small },
  words: { flex: 1, gap: SPACE.tiny },
  pieces: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  hole: {
    backgroundColor: colours.paperDeep,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#c9a877',
    boxShadow: SHADOW.pressedIn,
  },
  dot: { position: 'absolute', left: -2, top: -2 },
  rewards: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: SPACE.small },
  reward: { alignItems: 'center', gap: 2 },
  gift: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 6,
    backgroundColor: colours.paperLight,
    borderWidth: 2,
    borderColor: colours.paperEdge,
  },
  amount: { paddingRight: 5 },
});
