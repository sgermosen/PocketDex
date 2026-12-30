import type { AvatarLook, GiftInfo, Grant } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import type { ComponentRef } from 'react';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { playFx } from '../../fx/index.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import type { RewardPicture } from '../../ui/index.ts';
import {
  Button,
  colours,
  Drawn,
  glide,
  Icon,
  inSentences,
  mix,
  Page,
  problemText,
  rewardOf,
  SHADOW,
  SPACE,
  say,
  TOUCH_BIG,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { Hands } from './hands.ts';
import { Parcel } from './Parcel.tsx';
import { parcelArt } from './parcel-art.ts';
import { useSteady } from './use-steady.ts';

export interface OpenParcelProps {
  parcel: GiftInfo;
  /** The face of whoever has sent it, when this phone knows it. */
  sender: AvatarLook | null;
  hands: Hands;
  /** Parcels that stand behind this one, as many as can be seen. */
  behind: readonly (AvatarLook | null)[];
  onShake(): void;
  onDone(): void;
  onGive(): void;
}

/** The first parcel is explained by a hand. Later it only comes when nobody has shaken for a while. */
const SHAKEN = 'seen:shake';
const PATIENCE_MS = 7_000;
/** After the paper: the voice of the picture, then the treat, then the way on. A tired finger that still taps meets nothing before that. */
const SPEAKS_MS = 480;
const DROPS_MS = 950;
const GOES_ON_MS = 800;

/** One parcel at a time, and nothing hurries: how many still lie there is only seen, never counted. */
export function OpenParcel({ parcel, sender, hands, behind, onShake, onDone, onGive }: OpenParcelProps) {
  const t = useText();
  const { width, height } = useWindowDimensions();
  const steady = useSteady();
  const knows = useGame((g) => !!g.player.flags[SHAKEN]);
  const name = t.nickname(parcel.from.nickname);
  const { state, error } = hands;
  const open = state === 'open';
  const idle = useIdle(state);
  const size = Math.round(Math.max(132, Math.min(330, width * 0.6, height * 0.27)));

  const shake = (): void => {
    onShake();
    if (!knows) useGame.getState().run({ type: 'flag', key: SHAKEN, value: 1 });
  };
  const line =
    state === 'closed' ? t('gifts.shake') : state === 'wait' ? t('common.network.loading') : t('gifts.again');
  return (
    <Page
      title={t('gifts.title')}
      icon="gift"
      onBack={nav.back}
      backSign="close"
      footer={
        <View style={styles.footer}>
          {open ? (
            <Lovely onPress={onDone} />
          ) : (
            <>
              {steady ? (
                <Button label={t('gifts.shakeButton')} icon="parcel" size="big" wide onPress={shake} testID="shake" />
              ) : null}
              <Button
                label={t('gifts.give')}
                icon="hand-in-hand"
                kind={steady ? 'quiet' : 'secondary'}
                wide
                onPress={onGive}
                testID="give"
              />
            </>
          )}
        </View>
      }
    >
      <View style={styles.stage}>
        <View style={{ width: size, height: size }}>
          {open ? null : <Pile behind={behind} size={size} />}
          <Parcel
            from={sender}
            state={state}
            size={size}
            label={inSentences([t('gifts.parcel', { name }), line])}
            hint={state === 'closed' && !steady && (!knows || idle)}
            onShake={shake}
          />
          {open ? <Picture parcel={parcel} size={size} /> : null}
        </View>
        {open ? (
          <Inside parcel={parcel} name={name} />
        ) : (
          <View style={styles.words}>
            <Words kind="title" align="center">
              {line}
            </Words>
            <Words align="center" color="soft">
              {t('gifts.from', { name })}
            </Words>
            {error && state === 'closed' ? (
              <View style={styles.trouble} testID="trouble">
                <Icon name="postman" size={40} />
                <Words kind="strong" style={styles.problem}>
                  {problemText(t, error)}
                </Words>
              </View>
            ) : null}
          </View>
        )}
      </View>
    </Page>
  );
}

/** true after a while in which nothing has happened to this parcel. */
function useIdle(state: string): boolean {
  const [since, setSince] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSince(state), PATIENCE_MS);
    return () => {
      clearTimeout(timer);
      setSince(null);
    };
  }, [state]);
  return since === state;
}

/** Others stand behind it and look out on both sides. */
function Pile({ behind, size }: { behind: readonly (AvatarLook | null)[]; size: number }) {
  const small = Math.round(size * 0.56);
  return behind.slice(0, 2).map((avatar, i) => (
    <View
      key={i}
      style={[
        styles.behind,
        { [i ? 'left' : 'right']: -small * 0.42, bottom: size * 0.06, width: small, height: small },
      ]}
      aria-hidden
    >
      <Drawn drawing={parcelArt((avatar ?? DEFAULT_AVATAR).color).whole} size={small} />
    </View>
  ));
}

/** The message itself comes up out of the paper, with its light and its own voice. */
function Picture({ parcel: { emote }, size }: { parcel: GiftInfo; size: number }) {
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

function Inside({ parcel: { emote, grants }, name }: { parcel: GiftInfo; name: string }) {
  const t = useText();
  const { language, readAloud } = useTheme();
  const content = useGame((g) => g.content);
  const word = t(`common.emote.${emote}`);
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
      <Words kind="display" align="center">
        {word}
      </Words>
      <Words align="center" color="soft">
        {t('gifts.from', { name })}
      </Words>
      {treats.map((treat, i) => (
        <IntoBag key={i} treat={treat} text={into[i]!} />
      ))}
    </Animated.View>
  );
}

const TREAT = 52;
const SATCHEL = 64;
/** The treat hops into a small satchel and looks out of it. The bag of the screen below may be hidden. */
function IntoBag({ treat, text }: { treat: RewardPicture; text: string }) {
  const { calm } = useTheme();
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
    <View style={styles.bag}>
      <View style={styles.satchel} aria-hidden>
        <Animated.View style={[styles.treat, falling]}>
          <Icon name={treat.icon} size={TREAT} />
        </Animated.View>
        <Animated.View style={satchel}>
          <Icon name="satchel" size={SATCHEL} />
        </Animated.View>
      </View>
      <Words kind="strong" style={styles.problem}>
        {text}
      </Words>
    </View>
  );
}

/** Its place is there from the beginning, so that nothing jumps under a finger. */
function Lovely({ onPress }: { onPress(): void }) {
  const t = useText();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), GOES_ON_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View style={styles.lovely}>
      {ready ? (
        <Animated.View entering={FadeIn.duration(200)}>
          <Button label={t('gifts.lovely')} icon="heart" size="big" wide onPress={onPress} testID="lovely" />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { gap: SPACE.small },
  lovely: { minHeight: TOUCH_BIG },
  stage: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE.small, paddingTop: SPACE.small },
  words: { alignItems: 'center', gap: SPACE.tiny, alignSelf: 'stretch' },
  behind: { position: 'absolute' },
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
  trouble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.small,
    marginTop: SPACE.small,
    paddingVertical: SPACE.small,
    paddingHorizontal: SPACE.medium,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: mix(colours.sky, colours.paper, 0.45),
    backgroundColor: mix(colours.sky, colours.paperLight, 0.8),
  },
  problem: { flexShrink: 1 },
  bag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium,
    marginTop: SPACE.medium,
    paddingVertical: SPACE.small,
    paddingHorizontal: SPACE.normal,
    borderRadius: 24,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  satchel: { width: SATCHEL, height: SATCHEL + 14, justifyContent: 'flex-end' },
  treat: { position: 'absolute', top: -8, left: (SATCHEL - TREAT) / 2 },
});
