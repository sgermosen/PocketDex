import type { GameContent } from '@game/core';
import type { Translator } from '@game/i18n';
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { colours, Drawn, feel, glide, ROUND, SPACE, say, useText, useTheme, Words } from '../../ui/index.ts';
import type { Chapter } from './book.ts';
import { coveredGlobe } from './little-globe.ts';

/** When it wakes up. */
export const asleepWords = ({ name, waitsFor }: Chapter, t: Translator): string => {
  const globe = name ?? '';
  return waitsFor ? t('album.asleep.text', { globe, before: waitsFor }) : t('album.asleep.alone', { globe });
};

export interface AsleepProps {
  chapter: Chapter;
  content: GameContent;
  /** On top and lying still. */
  open: boolean;
  /** Room on the leaf. */
  width: number;
  height: number;
}

/** The globe under its cloth, in the evening light. No lock and nothing to load; whoever touches it hears when it wakes up. */
export function Asleep({ chapter, content, open, width, height }: AsleepProps) {
  const t = useText();
  const { fontScale } = useWindowDimensions();
  const { calm, readAloud, language } = useTheme();
  const realm = content.realmById.get(chapter.id);
  const drawing = useMemo(() => (realm ? coveredGlobe(realm) : null), [realm]);
  const words = asleepWords(chapter, t);
  const swing = useSharedValue(0);
  const down = useSharedValue(0);
  const quiet = useRef<() => void>(undefined);
  const tell = (): void => {
    quiet.current = say({ text: words, language });
  };
  const latest = useRef(tell);
  latest.current = tell;
  useEffect(() => {
    if (!open) return;
    if (readAloud) latest.current();
    return () => quiet.current?.();
  }, [open, readAloud]);
  const move = useAnimatedStyle(() => ({
    transformOrigin: 'bottom center',
    transform: [{ rotate: `${swing.value * 4}deg` }, { scale: 1 - 0.03 * down.value }],
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={words}
      onPressIn={() => {
        down.value = glide(1, calm, 'press');
      }}
      onPressOut={() => {
        down.value = glide(0, calm, 'pop');
      }}
      onPress={() => {
        feel.tap();
        tell();
        // it turns over in its sleep
        if (!calm)
          swing.value = withSequence(
            withTiming(-1, { duration: 130 }),
            withTiming(0.8, { duration: 200 }),
            glide(0, false, 'sway'),
          );
      }}
      style={styles.evening}
      testID="asleep"
    >
      <View style={styles.sky} aria-hidden>
        {STARS.map(([left, top, size, light]) => (
          <View key={`${left}`} style={[styles.star, { left: `${left}%`, top: `${top}%`, opacity: light }]}>
            <Svg width={size} height={size} viewBox="0 0 24 24">
              <Path d="M12 1Q13.6 10.4 23 12Q13.6 13.6 12 23Q10.4 13.6 1 12Q10.4 10.4 12 1Z" fill={colours.honey} />
            </Svg>
          </View>
        ))}
      </View>
      {drawing ? (
        <Animated.View style={move}>
          <Drawn drawing={drawing} size={Math.round(Math.max(96, Math.min(300, width * 0.62, height * 0.44)))} />
        </Animated.View>
      ) : null}
      <Words kind="heading" align="center" style={{ maxWidth: Math.round(228 * Math.min(1.4, fontScale)) }}>
        {words}
      </Words>
    </Pressable>
  );
}

/** Left and top in percent, size, and how brightly they shine. They keep away from the globe and from the words. */
const STARS = [
  [9, 9, 20, 0.95],
  [27, 4, 12, 0.6],
  [48, 9, 15, 0.8],
  [70, 5, 11, 0.6],
  [85, 13, 22, 0.95],
  [5, 29, 11, 0.6],
  [90, 34, 12, 0.7],
] as const;

const styles = StyleSheet.create({
  evening: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.normal,
    padding: SPACE.normal,
    borderRadius: ROUND.small,
    // evening above, lamplight below
    backgroundImage: `linear-gradient(180deg, #bfc6f2, #dcd5f3 30%, #f8e3e4 58%, #ffeecb 80%, ${colours.paperLight})`,
  },
  // a sky of its own, without the padding: a phone counts percent only from inside of that
  sky: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  star: { position: 'absolute' },
});
