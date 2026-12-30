import { daypart } from '@game/core';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nav, useInFront } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { OnStage, useStageMissing } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  ECLIPSE_SIGN,
  GrownUpLine,
  Portrait,
  readerIsOn,
  SPACE,
  Speaker,
  say,
  TOUCH,
  tellListener,
  useCrowded,
  useText,
  useTheme,
} from '../../ui/index.ts';
import { Meadow } from './Meadow.tsx';
import { PictureButton } from './PictureButton.tsx';
import type { Question } from './question.ts';
import { questionAt } from './question.ts';
import { comesAfter, RULES, Rules } from './Rules.tsx';
import { Wings } from './Wings.tsx';

/** A phone without a voice for this language never says that it has finished. */
const VOICE_MOST_MS = 9_000;
/** Points that the question and its buttons will need, so that nothing jumps when they come. */
const ANSWER = { walk: 188, late: 152, early: 152, covered: 0 } as const;
/** Wick, when the line for the grown-up stands beside it. */
const BESIDE = 56;
/** On a lower screen, counted in letters, the rules move closer together. Otherwise the new friend stands behind them. */
const LOW = 700;
/** How often the door looks whether it has become late, or morning. */
const LOOK_MS = 30_000;

const questionNow = (): Question =>
  questionAt(
    useGame.getState().wouldRefuse({ type: 'outing.start', together: true }),
    daypart({ now: services.clock.now(), tz: services.clock.tz() }),
  );

/**
 * Beat 7. The door opens. Both answers are good ones, and while the globe sleeps nobody is asked at all. While the moon covers the sun there are
 * no rules for a walk either, because the first of them is "Eyes up".
 */
export function Door({ onLeave }: { onLeave(walk: boolean): void }) {
  const t = useText();
  const { calm, readAloud, language } = useTheme();
  const { height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const realm = useGame((g) => g.player.realm);
  const friend = useGame((g) => (g.player.buddy ? g.player.creatures[g.player.buddy] : undefined));
  const species = useGame((g) => (friend ? g.content.speciesById.get(friend.speciesId) : undefined));
  const missing = useStageMissing();
  const inFront = useInFront();
  const [question, setQuestion] = useState(questionNow);
  const [asks, setAsks] = useState(false);
  const crowded = useCrowded();
  const covered = question === 'covered';

  // whoever has read the text for grown-ups comes back later than they went
  useEffect(() => {
    if (!inFront) return;
    const look = (): void => setQuestion(questionNow());
    look();
    const timer = setInterval(look, LOOK_MS);
    return () => clearInterval(timer);
  }, [inFront]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another language does not begin the three pictures again
  useEffect(() => {
    if (asks || covered) return;
    const ask = (): void => setAsks(true);
    let seen = false;
    let heard = !readAloud;
    const pictures = RULES.map((_, i) => setTimeout(() => services.audio.play('sticker-press'), comesAfter(i)));
    const all = setTimeout(() => {
      seen = true;
      if (heard) ask();
    }, comesAfter(RULES.length));
    const late = setTimeout(ask, VOICE_MOST_MS);
    const rules = RULES.map(({ text }) => t(text)).join(' ');
    // nobody goes out without them, and an ear does not see that three pictures have come
    const told = setTimeout(() => readerIsOn() && tellListener(rules), comesAfter(0));
    const quiet = readAloud
      ? say({
          text: rules,
          who: 'nana',
          language,
          onDone() {
            heard = true;
            if (seen) ask();
          },
        })
      : null;
    return () => {
      for (const one of [...pictures, all, late, told]) clearTimeout(one);
      quiet?.();
    };
  }, [covered]);

  const walk = (): void => {
    const now = questionNow();
    // it has struck eight while they looked for their shoes
    if (now === 'walk') onLeave(true);
    else setQuestion(now);
  };
  const night = question === 'late';
  const low = (height - insets.top - insets.bottom) / fontScale < LOW;
  const read = nav.has('legal') ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('onboarding.door.read')}
      onPress={() => nav.push('legal', { text: 'before-the-first-walk' })}
      style={styles.read}
      testID="door-read"
    >
      <GrownUpLine text={t('onboarding.door.read')} />
    </Pressable>
  ) : null;
  return (
    <>
      {missing ? <Meadow light={night ? 'night' : 'day'} /> : null}
      <OnStage
        scene={
          friend
            ? {
                kind: 'showcase',
                realm,
                subject: {
                  creature: { key: friend.uid, speciesId: friend.speciesId, size: friend.size, clip: 'wave' },
                },
              }
            : null
        }
        footer={
          <>
            {covered ? null : <Rules low={low} />}
            {crowded || covered ? null : read}
            <View style={crowded ? null : { minHeight: ANSWER[question] }}>
              {asks || covered ? (
                <Animated.View
                  entering={calm ? FadeIn.duration(200) : FadeInDown.duration(360)}
                  style={crowded ? styles.close : styles.asks}
                >
                  <Speaker
                    face={question === 'walk' ? 'happy' : 'calm'}
                    text={t(covered ? 'common.error.eclipse' : `onboarding.door.${question}`)}
                    {...(covered ? { title: ECLIPSE_SIGN } : crowded && read ? { title: read, size: BESIDE } : {})}
                  />
                  {question !== 'walk' ? (
                    <Button
                      label={t(night ? 'onboarding.door.goodNight' : 'home.asleep.garden')}
                      icon={night ? 'moon' : 'tab-garden'}
                      size="big"
                      wide
                      onPress={() => onLeave(false)}
                      testID={night ? 'door-good-night' : 'door-garden'}
                    />
                  ) : (
                    <View style={styles.buttons}>
                      <PictureButton
                        label={t('onboarding.door.notToday')}
                        icon="sofa"
                        kind="secondary"
                        onPress={() => onLeave(false)}
                        testID="door-not-today"
                      />
                      <PictureButton
                        label={t('common.button.letsGo')}
                        icon="walk"
                        kind="primary"
                        onPress={walk}
                        testID="door-lets-go"
                      />
                    </View>
                  )}
                </Animated.View>
              ) : null}
            </View>
          </>
        }
        instead={species ? <Portrait species={species} size={Math.min(200, height * 0.22)} /> : null}
        testID="door"
      />
      <Wings />
    </>
  );
}

const styles = StyleSheet.create({
  read: { minHeight: TOUCH, marginVertical: -SPACE.tiny, justifyContent: 'center' },
  asks: { gap: SPACE.medium },
  close: { gap: SPACE.small },
  buttons: { flexDirection: 'row', gap: SPACE.small },
});
