/** What was in the parcel: a picture that says something, and perhaps a treat. */
import type { GiftInfo, Grant } from '@game/core';
import type { ComponentRef } from 'react';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { playFx } from '../../fx/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import type { RewardPicture } from '../../ui/index.ts';
import {
  colours,
  glide,
  Icon,
  inSentences,
  rewardOf,
  SHADOW,
  SPACE,
  say,
  useFreeWindow,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { TYPE } from '../../ui/theme/type.ts';
import { isLow } from './friends.ts';

/** First the light, then the voice of the picture, then the treat: one thing after the other. */
const SPEAKS_MS = 480;
const DROPS_MS = 950;

/** The message itself comes up out of the paper, with its light and its own voice. */
export function Picture({ parcel: { emote }, size }: { parcel: GiftInfo; size: number }) {
  const { calm } = useTheme();
  const place = useRef<ComponentRef<typeof View>>(null);
  const up = useSharedValue(0);
  useEffect(() => {
    up.value = withDelay(calm ? 0 : 140, glide(1, calm, 'pop'));
  }, [calm, up]);
  useEffect(() => {
    services.audio.play('gift');
    services.haptics.play('success');
    place.current?.measureInWindow((x, y, w, h) => playFx('burst', { at: { x: x + w / 2, y: y + h / 2 } }));
    const timer = setTimeout(() => services.audio.play(`emote-${emote}`), SPEAKS_MS);
    return () => clearTimeout(timer);
  }, [emote]);
  const picture = useAnimatedStyle(() => ({
    opacity: Math.min(1, up.value * 2),
    transform: [{ translateY: (1 - up.value) * size * 0.2 }, { scale: 0.3 + 0.7 * up.value }],
  }));
  const light = useAnimatedStyle(() => ({ opacity: up.value }));
  return (
    <View ref={place} collapsable={false} style={[StyleSheet.absoluteFill, styles.picture]} aria-hidden>
      <Animated.View style={[styles.light, light]} />
      <Animated.View style={picture}>
        <Icon name={`emote-${emote}`} size={Math.round(size * 0.78)} />
      </Animated.View>
    </View>
  );
}

/** So wide is a letter of the largest kind. */
const LETTER = 19;
/** On a very small phone the largest letters grow less: the picture, its word, the name and the treat are one moment, and nobody scrolls to its end. */
const USUAL = { satchel: 64, treat: 52, letters: TYPE.strong.grow };
const SMALL = { satchel: 52, treat: 42, letters: 1.25 };

export function Inside({ parcel: { emote, grants }, name }: { parcel: GiftInfo; name: string }) {
  const t = useText();
  const { width, height, fontScale } = useFreeWindow();
  const { letters } = isLow(height) ? SMALL : USUAL;
  const letter = LETTER * Math.max(1, Math.min(fontScale, TYPE.display.grow));
  const { language, readAloud } = useTheme();
  const content = useGame((g) => g.content);
  const message = `common.emote.${emote}` as const;
  // a friend with a newer app may have sent one that this version does not know yet
  const word = t.has(message) ? t(message) : t('common.reward.present');
  const treats = grants.map((grant: Grant) => rewardOf(grant, content, t));
  const into = treats.map(({ label }) => t('gifts.bag', { treat: label }));
  const spoken = inSentences([word, t('gifts.from', { name }), ...into]);
  const first = useRef({ spoken, word, language, readAloud });
  useEffect(() => {
    const { spoken, word, language, readAloud } = first.current;
    AccessibilityInfo.announceForAccessibility(spoken);
    if (readAloud) return say({ text: word, language });
  }, []);
  return (
    <Animated.View entering={FadeIn.delay(220).duration(240)} style={styles.words}>
      {/* in two lines it would push the treat out of a small phone */}
      <Words kind={word.length * letter > width - 2 * SPACE.normal ? 'title' : 'display'} align="center">
        {word}
      </Words>
      <Words align="center" color="soft" maxFontSizeMultiplier={letters}>
        {t('gifts.from', { name })}
      </Words>
      {treats.map((treat, i) => (
        <IntoBag key={i} treat={treat} text={into[i]!} />
      ))}
    </Animated.View>
  );
}

/** The treat hops into a small satchel and looks out of it. The bag of the screen below may be hidden. */
function IntoBag({ treat, text }: { treat: RewardPicture; text: string }) {
  const { calm } = useTheme();
  const low = isLow(useFreeWindow().height);
  const { satchel: bag, treat: small, letters } = low ? SMALL : USUAL;
  const way = useSharedValue(0);
  const hop = useSharedValue(1);
  useEffect(() => {
    way.value = calm ? 1 : withDelay(DROPS_MS - 420, withTiming(1, { duration: 420 }));
    const timer = setTimeout(() => {
      services.audio.play('sticker-press');
      services.haptics.play('light');
      if (calm) return;
      hop.value = 1.18;
      hop.value = glide(1, calm, 'pop');
    }, DROPS_MS);
    return () => clearTimeout(timer);
  }, [calm, way, hop]);
  const falling = useAnimatedStyle(() => {
    const t = way.value;
    return {
      opacity: Math.min(1, t * 5),
      transform: [{ translateY: -110 * (1 - t) * (1 - t) }, { rotate: `${-14 + 60 * (1 - t)}deg` }],
    };
  });
  const satchel = useAnimatedStyle(() => ({ transform: [{ scale: hop.value }] }));
  return (
    <View style={[styles.bag, low && styles.flat]}>
      <View style={[styles.satchel, { width: bag, height: bag + 14 }]} aria-hidden>
        <Animated.View style={[styles.treat, { left: (bag - small) / 2 }, falling]}>
          <Icon name={treat.icon} size={small} />
        </Animated.View>
        <Animated.View style={satchel}>
          <Icon name="satchel" size={bag} />
        </Animated.View>
      </View>
      <Words kind="strong" maxFontSizeMultiplier={letters} style={styles.into}>
        {text}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  // the picture has air around it for its light: its word comes close, and on a small phone the treat stands above the button
  words: { alignItems: 'center', gap: SPACE.tiny, alignSelf: 'stretch', marginTop: -SPACE.medium },
  picture: { alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  light: {
    position: 'absolute',
    top: '-14%',
    right: '-14%',
    bottom: '-14%',
    left: '-14%',
    backgroundImage:
      'radial-gradient(circle, rgba(255,205,96,0.75) 0%, rgba(255,205,96,0.28) 45%, rgba(255,205,96,0) 70%)',
  },
  bag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium,
    marginTop: SPACE.small,
    paddingVertical: SPACE.small,
    paddingHorizontal: SPACE.normal,
    borderRadius: 24,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  flat: { paddingVertical: SPACE.tiny },
  into: { flexShrink: 1 },
  satchel: { justifyContent: 'flex-end' },
  treat: { position: 'absolute', top: -8 },
});
