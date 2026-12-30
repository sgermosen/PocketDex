import { daypart } from '@game/core';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { nav, useInFront } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { OnStage, useStageMissing } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Button,
  Card,
  colours,
  GrownUpLine,
  Icon,
  Portrait,
  SPACE,
  Speaker,
  say,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { Meadow } from './Meadow.tsx';
import { PictureButton } from './PictureButton.tsx';
import type { Question } from './question.ts';
import { questionAt } from './question.ts';
import { Wings } from './Wings.tsx';

/** Sentence 1 of the safety concept, one picture for each part. The pictures are for whoever cannot read it. */
const RULES = [
  { icon: 'look-up', text: 'onboarding.door.eyes' },
  { icon: 'hand-in-hand', text: 'onboarding.door.hands' },
  { icon: 'stand-still', text: 'onboarding.door.still' },
] as const satisfies ReadonlyArray<{ icon: IconName; text: string }>;

/** The three pictures come one after the other, then the question. */
const FIRST_MS = 900;
const EACH_MS = 650;
const ASK_MS = FIRST_MS + EACH_MS * RULES.length;
/** A phone without a voice for this language never says that it has finished. */
const VOICE_MOST_MS = 9_000;
/** Points that the question and its buttons will need, so that nothing jumps when they come. */
const ANSWER = { walk: 188, late: 152, early: 152 } as const;
/** How often the door looks whether it has become late, or morning. */
const LOOK_MS = 30_000;

const questionNow = (): Question =>
  questionAt(
    useGame.getState().wouldRefuse({ type: 'outing.start', together: true }) === 'quietHours',
    daypart({ now: services.clock.now(), tz: services.clock.tz() }),
  );

/** Beat 7. The door opens. Both answers are good ones, and while the globe sleeps nobody is asked at all. */
export function Door({ onLeave }: { onLeave(walk: boolean): void }) {
  const t = useText();
  const { calm, readAloud, language } = useTheme();
  const { height } = useWindowDimensions();
  const realm = useGame((g) => g.player.realm);
  const friend = useGame((g) => (g.player.buddy ? g.player.creatures[g.player.buddy] : undefined));
  const species = useGame((g) => (friend ? g.content.speciesById.get(friend.speciesId) : undefined));
  const missing = useStageMissing();
  const inFront = useInFront();
  const [question, setQuestion] = useState(questionNow);
  const [asks, setAsks] = useState(false);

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
    if (asks) return;
    const ask = (): void => setAsks(true);
    let seen = false;
    let heard = !readAloud;
    const pictures = RULES.map((_, i) =>
      setTimeout(() => services.audio.play('sticker-press'), FIRST_MS + i * EACH_MS),
    );
    const all = setTimeout(() => {
      seen = true;
      if (heard) ask();
    }, ASK_MS);
    const late = setTimeout(ask, VOICE_MOST_MS);
    const quiet = readAloud
      ? say({
          text: RULES.map(({ text }) => t(text)).join(' '),
          who: 'nana',
          language,
          onDone() {
            heard = true;
            if (seen) ask();
          },
        })
      : null;
    return () => {
      for (const one of [...pictures, all, late]) clearTimeout(one);
      quiet?.();
    };
  }, []);

  const walk = (): void => {
    const now = questionNow();
    // it has struck eight while they looked for their shoes
    if (now === 'walk') onLeave(true);
    else setQuestion(now);
  };
  const night = question === 'late';
  const picture = height < 620 ? 40 : 54;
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
            <Card style={styles.rules}>
              {RULES.map(({ icon, text }, i) => (
                <Animated.View
                  key={icon}
                  style={styles.rule}
                  entering={
                    calm
                      ? FadeIn.delay(i * EACH_MS).duration(300)
                      : ZoomIn.delay(FIRST_MS + i * EACH_MS)
                          .springify()
                          .damping(13)
                          .stiffness(240)
                  }
                >
                  <Icon name={icon} size={picture} />
                  <Words kind="button" style={styles.words}>
                    {t(text)}
                  </Words>
                </Animated.View>
              ))}
            </Card>
            {nav.has('legal') ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('onboarding.door.read')}
                onPress={() => nav.push('legal', { text: 'before-the-first-walk' })}
                style={styles.read}
                testID="door-read"
              >
                <GrownUpLine text={t('onboarding.door.read')} />
              </Pressable>
            ) : null}
            <View style={{ minHeight: ANSWER[question] }}>
              {asks ? (
                <Animated.View entering={calm ? FadeIn.duration(200) : FadeInDown.duration(360)} style={styles.asks}>
                  <Speaker face={question === 'walk' ? 'happy' : 'calm'} text={t(`onboarding.door.${question}`)} />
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
  rules: { gap: SPACE.small, paddingVertical: SPACE.medium },
  rule: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, color: colours.ink },
  read: { minHeight: 44, justifyContent: 'center' },
  asks: { gap: SPACE.medium },
  buttons: { flexDirection: 'row', gap: SPACE.small },
});
