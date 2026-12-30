import type { GameContent, PartyMember, PlayerState } from '@game/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStage, useStageMissing } from '../../../stage/index.ts';
import { useGame } from '../../../state/index.ts';
import {
  Button,
  Card,
  KeeperMedallion,
  Page,
  Portrait,
  Rewards,
  SPACE,
  Speaker,
  say,
  toSay,
  useText,
  useTheme,
  Words,
} from '../../../ui/index.ts';
import { Duo } from '../Duo.tsx';
import { LOW } from '../measures.ts';
import { friendOf } from '../people.ts';
import { whoWouldHelp } from '../solo.ts';
import { useDuo } from '../use-duo.ts';
import { tellListener } from '../use-ease.ts';
import type { Smiles } from './Play.tsx';
import type { CheerOffOf } from './room.ts';
import { thanksOf } from './room.ts';

/** With less than this above the card nobody is drawn there: they would be as small as beads. */
const ROOM = 150;
/** "Done" comes up where the big toy was a moment ago, and a child of four drums on. Nobody has read the card so soon. */
const DRUMS_MS = 1_300;

export interface EndProps {
  stage: CheerOffOf;
  /** null = it has ended while this phone was in a tunnel. What it has brought tells how. */
  won: boolean | null;
  /** null = nobody has seen the end. */
  smiles: Smiles | null;
  /** This player as it was before. */
  before: PlayerState;
  /** Everybody who sits here, me first. */
  people: readonly PartyMember[];
  /** Uids of the own friends who were there. */
  team: readonly string[];
  content: GameContent;
  onDone(): void;
  onAgain(): void;
}

/** Everybody together, in the order in which they sit. What it has brought comes a moment later, with the new player from the server. */
export function End({ stage, won: seen, smiles, before, people, team, content, onDone, onAgain }: EndProps) {
  const t = useText();
  const { calm, readAloud, language } = useTheme();
  const { height } = useWindowDimensions();
  const low = height < LOW;
  const insets = useSafeAreaInsets();
  /** How much is free above the card. */
  const [middle, setMiddle] = useState(0);
  const [card, setCard] = useState(0);
  const top = insets.top + SPACE.normal;
  const bottom = top + (card ? middle - card : 0);
  useStage(smiles?.scene ?? null, { covers: { top, bottom: height - bottom } });
  const missing = useStageMissing();
  const duo = useDuo();
  const player = useGame((g) => g.player);
  const album = useGame((g) => g.player.album);
  const met = useCallback((id: string): boolean => !!album[id]?.purified, [album]);
  const thanks = useMemo(
    () => (seen === false ? null : thanksOf(before, player, stage)),
    [seen, before, player, stage],
  );
  const won = seen ?? (thanks ? true : null);
  const { def, match } = stage;
  const guardian = thanks?.kind === 'step' ? content.speciesById.get(match.foes.at(-1)?.speciesId ?? '') : undefined;
  // decided once: a friend must not change its mind while somebody reads
  const [helper] = useState(() => whoWouldHelp({ ...player, team: [...team] }, match, content));
  const friend = helper ? friendOf(helper, player, content) : null;

  const title = t(won === null ? 'together.end.over' : won ? 'together.end.won' : 'together.end.lost');
  const more =
    won === null
      ? t('together.end.overText')
      : won
        ? thanks?.kind === 'helped'
          ? t('together.end.thanks')
          : null
        : friend
          ? t('together.end.helps', { name: friend.name })
          : t('together.end.sooner');
  const whole = toSay(title, more ?? undefined);
  useEffect(() => tellListener(whole), [whole]);
  useEffect(() => (readAloud ? say({ text: whole, language }) : undefined), [readAloud, whole, language]);
  const grants =
    thanks?.kind === 'stage'
      ? def.rewards
      : thanks?.kind === 'helped' && thanks.buttons
        ? [{ type: 'buttons' as const, amount: thanks.buttons }]
        : [];
  const face = low ? 58 : 76;
  const [since] = useState(() => performance.now());
  const seenIt = useRef(false);
  const once = (go: () => void) => () => {
    if (seenIt.current || performance.now() - since < DRUMS_MS) return;
    seenIt.current = true;
    go();
  };
  const page = (
    <Page
      testID={won === null ? 'coop-over' : won ? 'coop-won' : 'coop-lost'}
      footer={
        <>
          <Button
            label={t('together.end.done')}
            icon="sign-check"
            size="big"
            wide
            feeling="back"
            onPress={once(onDone)}
            testID="coop-done"
          />
          <Button
            label={t('together.end.again')}
            icon="stage-together"
            kind="secondary"
            onPress={once(onAgain)}
            style={styles.small}
            testID="coop-again"
          />
        </>
      }
    >
      <View style={styles.middle} onLayout={({ nativeEvent }) => setMiddle(nativeEvent.layout.height)}>
        <Animated.View
          onLayout={({ nativeEvent }) => setCard(nativeEvent.layout.height)}
          entering={calm ? FadeIn.duration(250) : FadeInDown.springify().damping(17).stiffness(190)}
        >
          <Card style={[styles.card, low && styles.lowCard]}>
            <Words kind={low ? 'heading' : 'title'} align="center">
              {title}
            </Words>
            <View style={styles.people}>
              {people.map((one) => (
                <View key={one.playerId} style={styles.person}>
                  <KeeperMedallion avatar={one.avatar} size={face} label={t.nickname(one.nickname)} />
                  <Words kind="label" align="center" lines={2} maxFontSizeMultiplier={1.15} aria-hidden>
                    {t.nickname(one.nickname)}
                  </Words>
                </View>
              ))}
            </View>
            {won === false && friend ? (
              <View style={styles.helper} testID="coop-helper">
                <Portrait species={friend.species} size={low ? 84 : 110} prismatic={friend.prismatic} element />
              </View>
            ) : null}
            {more ? (
              <Words kind="strong" align="center" testID="coop-more">
                {more}
              </Words>
            ) : null}
            {grants.length ? (
              <Animated.View entering={FadeIn.duration(300)} style={styles.presents} testID={`thanks-${thanks?.kind}`}>
                <Words kind="label" color="soft">
                  {t('together.end.presents')}
                </Words>
                <Rewards grants={grants} content={content} met={met} size={low ? 32 : 40} style={styles.grants} />
              </Animated.View>
            ) : null}
            {guardian ? (
              <View testID="thanks-step">
                <Speaker who="wick" face="happy" text={t('together.end.guardian', { name: guardian.name })} size={56} />
              </View>
            ) : null}
          </Card>
        </Animated.View>
      </View>
    </Page>
  );
  return (
    <View style={styles.fill}>
      {missing && smiles && bottom - top > ROOM ? (
        <Duo {...smiles} moves={duo} top={top} bottom={bottom - SPACE.normal} />
      ) : null}
      {page}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  middle: { flexGrow: 1, justifyContent: 'flex-end' },
  card: { gap: SPACE.medium },
  lowCard: { gap: SPACE.small, padding: SPACE.medium },
  people: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: SPACE.small },
  person: { width: '48%', alignItems: 'center', gap: 2 },
  helper: { alignItems: 'center' },
  presents: { alignItems: 'center', gap: SPACE.tiny },
  grants: { justifyContent: 'center' },
  small: { alignSelf: 'center' },
});
