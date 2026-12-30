import type { AvatarLook } from '@game/core';
import type { ComponentRef } from 'react';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { playFx } from '../../fx/index.ts';
import type { IconName } from '../../ui/index.ts';
import { colours, glide, Icon, MarkedFace, READING_WIDTH, SPACE, useSaid, useTheme, Words } from '../../ui/index.ts';
import { TYPE } from '../../ui/theme/type.ts';
import { isLarge } from './friends.ts';

export interface WayProps {
  from: AvatarLook;
  to: AvatarLook;
  /** Who has said yes and who still decides, at the edge of each face. */
  signs?: readonly [IconName | null, IconName | null];
  /** They sit together: nothing has to travel any more. 'now' = this very moment, and that is worth a few hearts. */
  together?: boolean | 'now';
  /** What travels between them, an envelope or a parcel, in the size that suits the faces. */
  travels(size: number): React.ReactNode;
}

/** The thread hangs up a little, like a line between two windows. */
const RISE = 0.3;
/** It stops where everybody can see it: on its way, not there yet. */
const STOP = 0.52;

/** The longest name of somebody, written as a title. */
const LONGEST_NAME = 280;

/** The two of them, and one sentence about it. This is the middle of a page. name = whoever is named in it. */
export function UnderWay({ words, name, ...way }: WayProps & { words: string; name?: string }) {
  const { width, fontScale } = useWindowDimensions();
  const roomy = width - 2 * SPACE.normal >= LONGEST_NAME * Math.min(fontScale, TYPE.title.grow);
  useSaid(words);
  return (
    <View style={styles.middleOfPage}>
      <Way {...way} />
      <Words kind="title" align="center" accessibilityLiveRegion="polite" style={styles.words}>
        {/* over two lines a name of two words reads like two people */}
        {name && roomy ? words.replace(name, name.replaceAll(' ', '\u00a0')) : words}
      </Words>
    </View>
  );
}

/** Two faces and a thread between them, with something that travels along it. Nobody has to read where it goes. */
function Way({ from, to, signs = [null, null], together = false, travels }: WayProps) {
  const { calm } = useTheme();
  const large = isLarge(useWindowDimensions().width);
  const [width, setWidth] = useState(0);
  const face = Math.round(Math.min(large ? 156 : 104, width * 0.27));
  const thread = Math.max(0, width - 2 * face);
  const rise = face * RISE;

  const way = useSharedValue(calm ? STOP : 0);
  const bob = useSharedValue(0);
  useEffect(() => {
    if (together) return;
    way.value = calm ? STOP : withDelay(250, withTiming(STOP, { duration: 1100, easing: Easing.out(Easing.cubic) }));
    if (calm) return;
    const swing = (to: number) => withTiming(to, { duration: 1200, easing: Easing.inOut(Easing.sin) });
    bob.value = withDelay(1350, withRepeat(withSequence(swing(1), swing(0)), -1));
    return () => {
      bob.value = 0;
    };
  }, [together, calm, way, bob]);
  const traveller = useAnimatedStyle(() => {
    const t = way.value;
    return {
      transform: [
        { translateX: (t - 0.5) * thread },
        // the height of the thread at this place
        { translateY: -4 * t * (1 - t) * rise - bob.value * 5 },
        { rotate: `${(0.5 - t) * -14}deg` },
      ],
    };
  });

  const place = useRef<ComponentRef<typeof View>>(null);
  const celebrates = together === 'now';
  useEffect(() => {
    if (!celebrates) return;
    const timer = setTimeout(
      () => place.current?.measureInWindow((x, y, w, h) => playFx('hearts', { at: { x: x + w / 2, y: y + h / 2 } })),
      MEET_MS,
    );
    return () => clearTimeout(timer);
  }, [celebrates]);

  const close = useSharedValue(0);
  useEffect(() => {
    close.value = together ? withDelay(calm ? 0 : MEET_MS / 2, glide(1, calm, 'pop')) : 0;
  }, [together, calm, close]);
  const near = (thread + face * 0.14) / 2;
  const left = useAnimatedStyle(() => ({ transform: [{ translateX: close.value * near }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: -close.value * near }] }));
  const heart = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, close.value * 2 - 1)),
    transform: [{ scale: Math.max(0, close.value) }],
  }));

  return (
    <View
      ref={place}
      collapsable={false}
      style={[styles.way, { height: face + rise + 8 }]}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      aria-hidden
    >
      {width > 0 ? (
        <>
          {together ? null : (
            <Svg width={thread} height={face} style={[styles.thread, { left: face }]}>
              <Path
                d={`M4 ${face / 2}Q${thread / 2} ${face / 2 - rise * 2} ${thread - 4} ${face / 2}`}
                fill="none"
                stroke={colours.stitch}
                strokeWidth={4}
                strokeDasharray={[9, 9]}
                strokeLinecap="round"
              />
            </Svg>
          )}
          <Animated.View style={left}>
            <MarkedFace avatar={from} size={face} sign={signs[0]} />
          </Animated.View>
          <Animated.View style={right}>
            <MarkedFace avatar={to} size={face} sign={signs[1]} />
          </Animated.View>
          {together ? (
            <Animated.View style={[styles.middle, heart]}>
              <Icon name="heart" size={Math.round(face * 0.44)} />
            </Animated.View>
          ) : (
            <Animated.View style={[styles.middle, { height: face }, traveller]}>
              {travels(Math.round(face * 0.65))}
            </Animated.View>
          )}
        </>
      ) : null}
    </View>
  );
}

/** When the two have come together. */
const MEET_MS = 700;

const styles = StyleSheet.create({
  middleOfPage: { flexGrow: 1, justifyContent: 'center', gap: SPACE.large, paddingVertical: SPACE.large },
  words: { alignSelf: 'center' },
  way: {
    width: '100%',
    // wider, and the two would lose sight of each other on a tablet
    maxWidth: READING_WIDTH,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  thread: { position: 'absolute', bottom: 0 },
  middle: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
