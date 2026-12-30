import type { TradeInfo } from '@game/core';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { T } from '../../ui/icons/draw.ts';
import { brumigo } from '../../ui/icons/things.ts';
import {
  colours,
  Drawn,
  glide,
  Icon,
  inSentences,
  Live,
  mix,
  SPACE,
  useFreeWindow,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { LARGE_LETTERS } from './table.ts';
import type { Light } from './trades.ts';
import { lights, STEPS } from './trades.ts';

/** The first one lays somebody down, then the other one. Two thumbs, and the teacup of the grown-ups. */
const FIRST = brumigo(T.leaf);
const SECOND = brumigo(T.violet);

export interface LightsProps {
  trade: TradeInfo;
  /** What the page has no room to write. The ear hears it here. */
  said?: string | undefined;
}
/** How far the two have come. It counts nothing and hurries nobody: a light that is on stays on. */
export function Lights({ trade, said }: LightsProps) {
  const t = useText();
  const { width, height, fontScale } = useFreeWindow();
  const low = height < 640;
  const large = width > 700;
  // on a very small phone, and with large letters, the hands need the room. The pictures say the same
  const plain = low || (fontScale > LARGE_LETTERS && !large);
  const size = low ? 40 : large ? 64 : plain ? 56 : 48;
  const now = lights(trade);
  const last = now.lastIndexOf('on');
  const steps = STEPS.map((step, i) => `${t(`trade.light.${step}`)}: ${t(`trade.lit.${now[i]!}`)}`);
  return (
    <Live
      says={said ?? null}
      silent={!said}
      style={styles.row}
      accessible
      accessibilityLabel={inSentences([said, ...steps])}
      testID="lights"
    >
      <View style={[styles.thread, { top: size / 2 - 2 }]} aria-hidden>
        {STEPS.slice(1).map((step, i) => (
          <View key={step} style={[styles.piece, i <= last && styles.lit]} />
        ))}
      </View>
      {STEPS.map((step, i) => (
        <View key={step} style={styles.step} aria-hidden>
          <Lamp state={now[i]!} size={size}>
            {step === 'show' || step === 'answer' ? (
              <Drawn drawing={step === 'show' ? FIRST : SECOND} size={Math.round(size * 0.66)} />
            ) : (
              <Icon name={step === 'nod' ? 'thumbs' : 'parents'} size={Math.round(size * 0.66)} />
            )}
          </Lamp>
          {plain ? null : (
            <Words kind="label" align="center" lines={2} {...(now[i] === 'off' ? { color: 'soft' } : {})}>
              {t(`trade.light.${step}`)}
            </Words>
          )}
        </View>
      ))}
    </Live>
  );
}

function Lamp({ state, size, children }: { state: Light; size: number; children: React.ReactNode }) {
  const { calm } = useTheme();
  const on = useSharedValue(state === 'on' ? 1 : 0);
  useEffect(() => {
    on.value = glide(state === 'on' ? 1 : 0, calm, 'pop');
  }, [state, calm, on]);
  const beat = useSharedValue(0);
  useEffect(() => {
    if (state !== 'now' || calm) return;
    const move = (to: number) => withTiming(to, { duration: 1_100, easing: Easing.inOut(Easing.sin) });
    beat.value = withRepeat(withSequence(move(1), move(0)), -1);
    return () => {
      beat.value = 0;
    };
  }, [state, calm, beat]);
  const glow = useAnimatedStyle(() => ({
    opacity: Math.max(0, on.value),
    transform: [{ scale: 0.7 + 0.3 * on.value }],
  }));
  const ring = useAnimatedStyle(() => ({
    opacity: 1 - 0.55 * beat.value,
    transform: [{ scale: 1 + 0.09 * beat.value }],
  }));
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={round}>
      <Animated.View style={[styles.glow, { borderRadius: size }, glow]} />
      {state === 'now' ? <Animated.View style={[StyleSheet.absoluteFill, styles.now, round, ring]} /> : null}
      <View style={[styles.lamp, round, state === 'on' ? styles.shines : state === 'now' ? styles.waits : styles.dark]}>
        <View style={state === 'off' && styles.asleep}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'stretch' },
  step: { flex: 1, alignItems: 'center', gap: SPACE.tiny },
  // from the middle of the first lamp to the middle of the last one
  thread: { position: 'absolute', left: '12.5%', right: '12.5%', height: 4, flexDirection: 'row' },
  piece: { flex: 1, backgroundColor: colours.paperEdge },
  lit: { backgroundColor: colours.honey },
  lamp: { alignItems: 'center', justifyContent: 'center', borderWidth: 3 },
  shines: { backgroundColor: '#fff0c2', borderColor: colours.honey },
  waits: { backgroundColor: colours.paperLight, borderColor: colours.honeyDeep },
  dark: { backgroundColor: colours.paperDeep, borderColor: colours.paperEdge },
  asleep: { opacity: 0.42 },
  now: { boxShadow: `0px 0px 0px 5px ${mix(colours.honey, colours.paper, 0.35)}` },
  glow: {
    position: 'absolute',
    top: -9,
    right: -9,
    bottom: -9,
    left: -9,
    backgroundImage: 'radial-gradient(circle, rgba(255,191,58,0.85) 40%, rgba(255,191,58,0) 72%)',
  },
});
