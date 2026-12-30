import type { Grant } from '@game/core';
import { BALANCE } from '@game/core';
import type { ComponentRef } from 'react';
import { Fragment, useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { playFx } from '../../fx/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import type { Vinyl } from '../../ui/index.ts';
import {
  Card,
  colours,
  feel,
  glide,
  Heard,
  inSentences,
  Rewards,
  SHADOW,
  SPACE,
  useSize,
  useText,
  useTheme,
  vinyl,
} from '../../ui/index.ts';

const PLACES = BALANCE.quests.stitchesPerCard;
const { buttons, thread } = BALANCE.reward.buttonCard;
const PRESENT: Grant[] = [
  { type: 'buttons', amount: buttons },
  { type: 'thread', amount: thread },
];
const PAINT = [colours.coral, colours.honey, colours.teal].map(vinyl);
/** First the thread runs to its place, then the button sits. Half a second for both. */
const THREAD_MS = 260;
const SEWN_MS = 500;
/** Shortest piece of thread between two places. */
const LEAST = 5;

/**
 * A strip of cardboard as buttons are sold on. Every quest of one's own sews one on, and a full card is worth a present.
 * `full`: the last one was sewn on just now. The rules have already laid an empty card there.
 */
export function ButtonCard({ stitches, full }: { stitches: number; full: boolean }) {
  const t = useText();
  const content = useGame((g) => g.content);
  const size = useWindowDimensions().width < 360 ? 28 : 36;
  const place = useRef<ComponentRef<typeof View>>(null);
  const sewn = full ? PLACES : stitches;
  const words = inSentences([t('quests.card', { have: sewn, need: PLACES }), t('quests.fullCard')]);

  const before = useRef(sewn);
  useEffect(() => {
    const more = sewn > before.current;
    before.current = sewn;
    if (!more) return;
    const timer = setTimeout(() => (full ? feast(place.current) : press()), SEWN_MS);
    return () => clearTimeout(timer);
  }, [sewn, full]);

  return (
    <View ref={place} collapsable={false} testID="button-card">
      <Card look="felt" colour={colours.wood} style={styles.card}>
        <Heard text={words} style={[styles.places, { flexBasis: PLACES * (size + LEAST) + LEAST }]}>
          <View style={styles.line} accessible accessibilityRole="image" accessibilityLabel={words}>
            {Array.from({ length: PLACES }, (_, i) => (
              <Fragment key={i}>
                <Thread sewn={i < sewn} />
                <Place size={size} sewn={i < sewn} paint={PAINT[i % PAINT.length]!} />
              </Fragment>
            ))}
            <Thread sewn={sewn >= PLACES} />
          </View>
        </Heard>
        <Heard text={words}>
          <Rewards grants={PRESENT} content={content} size={24} />
        </Heard>
      </Card>
    </View>
  );
}

/** One more button sits. */
function press(): void {
  services.audio.play('sticker-press');
  services.haptics.play('light');
}

function feast(card: ComponentRef<typeof View> | null): void {
  feel.success();
  card?.measureInWindow((x, y, width, height) => playFx('confetti', { at: { x: x + width / 2, y: y + height / 2 } }));
}

function Thread({ sewn }: { sewn: boolean }) {
  const [{ width }, line] = useSize();
  const way = useSharedValue(sewn ? 1 : 0);
  useEffect(() => {
    way.value = withTiming(sewn ? 1 : 0, { duration: THREAD_MS });
  }, [sewn, way]);
  return (
    <View {...line} style={styles.thread}>
      <View style={[styles.dashes, styles.faint]} />
      <View style={styles.window}>{width ? <Pulled way={way} width={width} /> : null}</View>
    </View>
  );
}
/** The dashes are pulled through behind a window, like a real thread. Made when its width is known, or it would lie there for a blink. */
function Pulled({ way, width }: { way: SharedValue<number>; width: number }) {
  const pulled = useAnimatedStyle(() => ({ transform: [{ translateX: (way.value - 1) * width }] }));
  return <Animated.View style={[styles.dashes, styles.strong, pulled]} />;
}

const HOLES = [
  [15.2, 15.2],
  [20.8, 15.2],
  [15.2, 20.8],
  [20.8, 20.8],
] as const;

function Place({ size, sewn, paint }: { size: number; sewn: boolean; paint: Vinyl }) {
  const { calm } = useTheme();
  const there = useSharedValue(sewn ? 1 : 0);
  useEffect(() => {
    there.value = sewn ? withDelay(THREAD_MS, glide(1, calm, 'pop')) : glide(0, calm, 'pop');
  }, [sewn, calm, there]);
  const button = useAnimatedStyle(() => ({
    opacity: Math.min(1, there.value * 2),
    transform: [{ scale: 0.5 + there.value * 0.5 }, { rotate: `${(there.value - 1) * 40}deg` }],
  }));
  return (
    <View style={[styles.hole, { width: size, height: size, borderRadius: size / 2 }]}>
      <Animated.View style={[styles.button, button]}>
        <Svg width={size} height={size} viewBox="0 0 36 36" aria-hidden>
          <Circle cx={18} cy={19.4} r={16} fill={paint.lip} stroke={paint.rim} strokeWidth={2} />
          <Circle cx={18} cy={17.4} r={16} fill={paint.face} stroke={paint.rim} strokeWidth={2} />
          <Circle cx={18} cy={18} r={10.4} fill={paint.shade} stroke={paint.light} strokeWidth={1.6} />
          {HOLES.map(([x, y]) => (
            <Circle key={`${x}-${y}`} cx={x} cy={y} r={1.9} fill={paint.rim} />
          ))}
          <Path
            d="M15.2 15.2L20.8 20.8M20.8 15.2L15.2 20.8"
            stroke={colours.cream}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    // with large letters the present moves below
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.small,
    paddingVertical: SPACE.small + 2,
    paddingHorizontal: SPACE.medium,
  },
  places: { flexGrow: 1 },
  line: { flexDirection: 'row', alignItems: 'center' },
  thread: { flex: 1, minWidth: LEAST, maxWidth: 40, height: 6, justifyContent: 'center' },
  window: { ...StyleSheet.absoluteFill, overflow: 'hidden', justifyContent: 'center' },
  dashes: { height: 0, borderTopWidth: 3, borderStyle: 'dashed' },
  faint: { borderColor: colours.stitch, opacity: 0.6 },
  strong: { borderColor: colours.berry },
  hole: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#c9a877',
    backgroundColor: colours.paperDeep,
    boxShadow: SHADOW.pressedIn,
  },
  button: { position: 'absolute', left: -2, top: -2 },
});
