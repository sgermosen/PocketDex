import type { GameContent, Grant, Species } from '@game/core';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import {
  Button,
  Card,
  Hearts,
  Portrait,
  Rewards,
  SPACE,
  Speaker,
  say,
  tellListener,
  toSay,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { Friend } from './people.ts';

export interface Outcome {
  won: boolean;
  /** Everybody who was there, with the hearts before and after. 2.4 = two hearts and a bit. */
  team: ReadonlyArray<Friend & { before: number; after: number }>;
  /** What the stage has brought. Empty = it goes on, for example with a guardian. */
  grants: readonly Grant[];
  /** Waits for the family on the next walk. */
  guardian: Species | null;
  /** The one who sat down last, and is curious now: it asks what is worth talking about on the bench. null = a guardian. */
  guest: Species | null;
  /** Would love to come along the next time. */
  helper: Friend | null;
}
export interface EndCardProps {
  outcome: Outcome;
  content: GameContent;
  met(id: string): boolean;
  low: boolean;
  onGoOn(): void;
  /** With the one who would love to help on a chair. */
  onAgain(): void;
}

const GROWS_MS = 900;

/** Everybody sits. When the guests are not tired yet there is a friend and another try, and nothing else. */
export function EndCard({ outcome, content, met, low, onGoOn, onAgain }: EndCardProps) {
  const t = useText();
  const { calm, readAloud, language } = useTheme();
  const { won, team, grants, guardian, guest, helper } = outcome;
  const title = t(won ? 'match.end.won' : 'match.end.lost');
  const more = won ? null : helper ? t('match.end.helps', { name: helper.name }) : t('match.end.sooner');
  const whole = toSay(title, more ?? undefined);
  /** Two voices at once are none: the guest waits until the headline has been read. */
  const [read, setRead] = useState(false);
  useEffect(() => tellListener(whole), [whole]);
  useEffect(() => {
    if (readAloud) return say({ text: whole, language, onDone: () => setRead(true) });
    // a moment later than the headline, also for the reader of the phone: it reads one after the other
    setRead(true);
  }, [readAloud, whole, language]);
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setGrown(true), GROWS_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Animated.View
      style={styles.all}
      entering={calm ? FadeIn.duration(250) : FadeInDown.springify().damping(17).stiffness(190)}
      testID={won ? 'match-won' : 'match-lost'}
    >
      <Card style={[styles.card, low && styles.lowCard]}>
        <Words kind={low ? 'heading' : 'title'} align="center">
          {title}
        </Words>
        {won ? (
          <>
            <View style={styles.team}>
              {team.map((one) => {
                const hearts = grown ? one.after : one.before;
                return (
                  <View key={one.uid} style={styles.friend}>
                    <Portrait
                      species={one.species}
                      size={low ? 54 : 72}
                      prismatic={one.prismatic}
                      nickname={one.name}
                    />
                    <Hearts
                      value={hearts}
                      size={low ? 13 : 17}
                      label={`${one.name}: ${t('common.count.hearts', { count: Math.floor(one.after) })}`}
                    />
                  </View>
                );
              })}
            </View>
            {grants.length ? (
              <View style={styles.presents}>
                <Words kind="label" color="soft">
                  {t('match.end.presents')}
                </Words>
                <Rewards grants={grants} content={content} met={met} size={low ? 32 : 40} style={styles.grants} />
              </View>
            ) : null}
            {guardian ? (
              <Speaker
                who="wick"
                face="happy"
                text={t('match.end.guardian', { name: guardian.name })}
                size={56}
                silent={!read}
              />
            ) : guest && !low ? (
              <Speaker who={guest.id} species={guest} text={guest.askTogether} size={56} silent={!read} />
            ) : null}
          </>
        ) : helper ? (
          <View style={styles.helper} testID="match-helper">
            <Portrait species={helper.species} size={low ? 84 : 116} prismatic={helper.prismatic} element />
            <Words kind="strong" align="center">
              {more}
            </Words>
          </View>
        ) : (
          <Words align="center">{more}</Words>
        )}
      </Card>
      {won ? (
        <Button label={t('match.end.goOn')} icon="sign-next" size="big" wide onPress={onGoOn} testID="match-go-on" />
      ) : (
        <>
          <Button
            label={t('common.button.tryAgain')}
            icon="stage-match"
            size="big"
            wide
            onPress={onAgain}
            testID="match-again"
          />
          <Button
            label={t('match.end.later')}
            icon="moon"
            kind="secondary"
            feeling="back"
            onPress={onGoOn}
            style={styles.later}
            testID="match-later"
          />
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  all: { gap: SPACE.medium },
  card: { gap: SPACE.medium },
  lowCard: { gap: SPACE.small, padding: SPACE.medium },
  team: { flexDirection: 'row', justifyContent: 'center', gap: SPACE.medium },
  friend: { alignItems: 'center', gap: SPACE.tiny },
  presents: { alignItems: 'center', gap: SPACE.tiny },
  grants: { justifyContent: 'center' },
  helper: { alignItems: 'center', gap: SPACE.small },
  later: { alignSelf: 'center' },
});
