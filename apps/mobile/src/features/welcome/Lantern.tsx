import { languageOf } from '@game/i18n';
import type { ComponentRef } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { playFx } from '../../fx/index.ts';
import { useMusic } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { OnStage, useStageMissing } from '../../stage/index.ts';
import { useDevice } from '../../state/index.ts';
import { Button, CoachMark, IconButton, SPACE, SPRING, Speaker, TOUCH_BIG, useText, useTheme } from '../../ui/index.ts';
import { DrawnLantern, lanternSize } from './DrawnLantern.tsx';
import { GlowingName } from './GlowingName.tsx';
import { Languages } from './Languages.tsx';
import { Sparks } from './Sparks.tsx';
import { Stands } from './Stands.tsx';

/** Spark, spark, flame. */
const STRIKES = 3;
/** How bright it is after each of them. Asleep it only glimmers. */
const LIGHT = [0.22, 0.46, 0.74, 1] as const;
/** The 3D picture brings its own light as soon as the flame burns. */
const LIGHT_BESIDE_THE_PICTURE = 0.3;
/** Points that a finger rubs until it counts as one more touch. */
const RUBBED = 120;
/** A finger may leave the lantern while it rubs. */
const AROUND = 220;
const HELP_AFTER_MS = 4_000;
/** Time to see the flame, before it talks. */
const LOOK_MS = 2_600;
const CORNER = 48;
/** Points from the middle of the free place to the sentence, below the foot of the lantern. */
const FOOT = {
  drawn: (width: number, height: number): number => lanternSize(width, height) / 2 + 14,
  // the camera shows 60 centimetres in 70 % of the free place, and takes its middle in steps of up to 20 points
  built: (width: number, room: number): number => Math.min(width, room) * 0.27 + 30,
};
/** Keeps its place from the beginning, so that the lantern stands still when Wick begins to talk. */
const TALK_HEIGHT = 104 + SPACE.small + TOUCH_BIG;

export interface LanternProps {
  lit: boolean;
  onLight(): void;
  onNext(): void;
  onFoot(points: number): void;
}

/** Beat 1. A dark attic, a lantern that glimmers in its sleep, and two people who wake it up. */
export function Lantern({ lit, onLight, onNext, onFoot }: LanternProps) {
  const t = useText();
  const { calm, language } = useTheme();
  const { width, height } = useWindowDimensions();
  const missing = useStageMissing();
  const [strikes, setStrikes] = useState(lit ? STRIKES : 0);
  const [help, setHelp] = useState(false);
  const [talks, setTalks] = useState(lit);
  const [choosing, setChoosing] = useState(false);
  /** Height of the free place. */
  const [room, setRoom] = useState(0);
  const place = useRef<ComponentRef<typeof View>>(null);
  /** Two quick thumbs may strike before the picture has changed. */
  const count = useRef(strikes);
  const finger = useRef({ x: 0, y: 0, rubbed: 0, down: false });
  useMusic(talks ? 'main-theme' : null);

  const strike = (): void => {
    if (count.current >= STRIKES) return;
    count.current++;
    setStrikes(count.current);
    setHelp(false);
    services.audio.unlock();
    services.haptics.play('soft');
    if (count.current < STRIKES) return services.audio.play('rub-warm', { rate: 0.95 + count.current * 0.12 });
    services.audio.play('wick-wakes');
    place.current?.measureInWindow((x, y, w, h) => playFx('burst', { at: { x: x + w / 2, y: y + h / 2 } }));
    onLight();
  };
  useEffect(() => {
    if (strikes >= STRIKES) return;
    const timer = setTimeout(() => setHelp(true), HELP_AFTER_MS);
    return () => clearTimeout(timer);
  }, [strikes]);
  useEffect(() => {
    if (!lit || talks) return;
    const timer = setTimeout(() => setTalks(true), LOOK_MS);
    return () => clearTimeout(timer);
  }, [lit, talks]);

  const down = ({ nativeEvent: { pageX: x, pageY: y } }: GestureResponderEvent): void => {
    finger.current = { x, y, rubbed: 0, down: true };
    strike();
  };
  /** The glove shows how to rub, so rubbing without letting go counts as well. */
  const rub = ({ nativeEvent: { pageX: x, pageY: y } }: GestureResponderEvent): void => {
    const last = finger.current;
    const rubbed = last.rubbed + Math.hypot(x - last.x, y - last.y);
    finger.current = { ...last, x, y, rubbed: rubbed % RUBBED };
    if (rubbed >= RUBBED) strike();
  };
  /** A screen reader activates without a finger. One time is enough there: nobody could see the sparks in between. */
  const activate = (): void => {
    if (finger.current.down) finger.current.down = false;
    else while (count.current < STRIKES) strike();
  };

  return (
    <OnStage
      scene={{ kind: 'title', lit }}
      under={
        <View style={styles.head}>
          {lit ? <GlowingName beside={CORNER + SPACE.normal + SPACE.small} /> : null}
          <IconButton
            icon="sign-language"
            label={t('onboarding.lantern.language')}
            size={CORNER}
            held={choosing}
            feeling={choosing ? 'close' : 'open'}
            onPress={() => setChoosing(!choosing)}
            style={styles.corner}
            testID="welcome-language"
          />
        </View>
      }
      footer={
        <View style={styles.talk}>
          {talks ? (
            <Animated.View entering={calm ? FadeIn.duration(200) : FadeInDown.duration(420)} style={styles.talk}>
              <Speaker face="laughing" text={t('onboarding.lantern.hello')} />
              <View style={styles.stretch} />
              <Button
                label={t('common.button.next')}
                icon="sign-right"
                size="big"
                wide
                feeling="page"
                onPress={onNext}
                testID="welcome-next"
              />
            </Animated.View>
          ) : null}
        </View>
      }
      instead={<Drawing lit={lit} strikes={strikes} />}
      testID="lantern"
    >
      <View
        ref={place}
        style={styles.middle}
        pointerEvents="box-none"
        collapsable={false}
        onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.height)}
      >
        {missing ? null : <Glow strikes={strikes} rest={lit ? LIGHT_BESIDE_THE_PICTURE : undefined} />}
        {strikes ? <Sparks key={strikes} count={4 + strikes * 5} /> : null}
        {lit ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('onboarding.lantern.wake')}
            onPressIn={down}
            onPressMove={rub}
            onPress={activate}
            pressRetentionOffset={AROUND}
            // whoever touches the dark beside the lantern makes a spark as well
            style={StyleSheet.absoluteFill}
            testID="wake"
          />
        )}
        {help && room ? (
          <CoachMark
            gesture={{ kind: 'rub', width: 110 }}
            at={{ x: width / 2, y: room / 2 }}
            below={missing ? FOOT.drawn(width, height) : FOOT.built(width, room)}
            size={Math.max(92, lanternSize(width, height) / 2)}
            text={t('onboarding.lantern.wake')}
          />
        ) : null}
      </View>
      <Stands size={lanternSize(width, height)} onFoot={onFoot} />
      {choosing ? (
        <Languages value={languageOf(language)} onChange={(locale) => useDevice.getState().change({ locale })} />
      ) : null}
    </OnStage>
  );
}

/** Light around the glass: it breathes in its sleep, flares up with every touch, and stays a little brighter each time. */
function Glow({ strikes, rest = LIGHT[strikes] ?? 1 }: { strikes: number; rest?: number | undefined }) {
  const { calm } = useTheme();
  const light = useSharedValue(strikes ? rest : 0);
  useEffect(() => {
    if (strikes) {
      light.value = withSequence(
        withTiming(Math.min(1, rest + 0.34), { duration: 90 }),
        withTiming(rest, { duration: 800 }),
      );
      return;
    }
    light.value = calm
      ? withTiming(rest, { duration: 600 })
      : withRepeat(
          withSequence(withTiming(rest * 1.7, { duration: 1_700 }), withTiming(rest, { duration: 2_000 })),
          -1,
        );
    return () => {
      light.value = rest;
    };
  }, [strikes, rest, calm, light]);
  const shine = useAnimatedStyle(() => ({ opacity: light.value, transform: [{ scale: 0.82 + light.value * 0.26 }] }));
  return <Animated.View style={[styles.glow, shine]} pointerEvents="none" />;
}

/** The lantern of phones without the 3D picture. It swings when it is touched. */
function Drawing({ lit, strikes }: { lit: boolean; strikes: number }) {
  const { calm } = useTheme();
  const { width, height } = useWindowDimensions();
  const swing = useSharedValue(0);
  useEffect(() => {
    if (!strikes || calm) return;
    swing.value = withSequence(withTiming(strikes % 2 ? -9 : 9, { duration: 90 }), withSpring(0, SPRING.sway));
  }, [strikes, calm, swing]);
  const move = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value}deg` }] }));
  return (
    <View style={styles.drawing}>
      <Glow strikes={strikes} />
      <Animated.View style={[styles.hangs, move]}>
        <DrawnLantern size={lanternSize(width, height)} lit={lit} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { minHeight: CORNER + 5, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', right: 0, top: 0 },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  talk: { minHeight: TALK_HEIGHT, gap: SPACE.small },
  stretch: { flex: 1 },
  drawing: { alignItems: 'center', justifyContent: 'center' },
  hangs: { transformOrigin: 'top' },
  glow: {
    position: 'absolute',
    width: 380,
    height: 380,
    borderRadius: 190,
    backgroundImage:
      'radial-gradient(circle, rgba(255,214,128,0.95) 0%, rgba(255,178,82,0.55) 28%, rgba(255,150,70,0.16) 54%, rgba(255,150,70,0) 70%)',
  },
});
