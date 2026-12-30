import { activeEvents, clockOfDay } from '@game/core';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FlipInEasyX, LinearTransition } from 'react-native-reanimated';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  both,
  colours,
  DURATION,
  Icon,
  iconOr,
  Page,
  READING_WIDTH,
  Row,
  Rows,
  Scroller,
  SoftEdges,
  SPACE,
  Speaker,
  TOUCH_BIG,
  useEdges,
  useGuide,
  useSamePlace,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { ButtonCard } from './ButtonCard.tsx';
import type { Entry } from './board.ts';
import { boardOf } from './board.ts';
import { QuestCard } from './QuestCard.tsx';
import { useCollecting } from './use-collecting.tsx';

/** The sheet has slid in, now the eye can be led. */
const ARRIVED_MS = 450;
/** On a lower phone every line counts: without a piece of the second card the board looks as if there was only one. */
const LOW = 640;
const GLIDE = LinearTransition.duration(DURATION.normal);

export function QuestsScreen() {
  const t = useText();
  const { calm } = useTheme();
  const low = useWindowDimensions().height < LOW;
  const quests = useGame((g) => g.player.quests);
  const day = useGame((g) => g.player.day);
  const content = useGame((g) => g.content);
  const board = useMemo(() => boardOf({ quests, day }, content), [quests, day, content]);
  // as the rules and the poster do: after a flight to the west the phone may still say yesterday
  const [festival] = activeEvents(content, clockOfDay(day.dayKey));

  const guide = useGuide();
  const { above, below, scrolls } = useEdges();
  const same = useSamePlace((y) => guide.list.current?.scrollTo({ y, animated: false }));
  const { show } = guide;
  const lead = useCallback(() => void show(eyesOn()), [show]);
  const { moment, collect, swap } = useCollecting(lead);
  const collectAndShow = (entry: Entry): void => {
    if (collect(entry)) void show(entry.quest.id);
  };

  /** What hangs there from the beginning comes in with the sheet. Only what is put up later turns over. */
  const [hung, setHung] = useState(false);
  useEffect(() => {
    setHung(true);
    const timer = setTimeout(lead, ARRIVED_MS);
    return () => {
      clearTimeout(timer);
      setHung(false);
    };
  }, [lead]);

  const cards = (entries: readonly Entry[]) =>
    entries.map((entry) => {
      const { quest, look } = entry;
      const done = look === 'done';
      return (
        <Animated.View
          key={`${quest.id} ${done}`}
          ref={guide.card(quest.id)}
          layout={GLIDE}
          {...(hung
            ? { entering: calm || done ? FadeIn.duration(DURATION.normal) : FlipInEasyX.duration(DURATION.scene) }
            : {})}
          style={quest.tier === 'together' && !done && styles.forTwo}
        >
          <QuestCard entry={entry} onCollect={() => collectAndShow(entry)} onSwap={() => void swap(entry)} />
        </Animated.View>
      );
    });

  const { next } = board;
  return (
    <Page
      title={t('home.side.quests')}
      icon="quests"
      onBack={nav.back}
      backSign="close"
      scroll={false}
      footer={
        <>
          <Animated.View layout={GLIDE}>
            <ButtonCard stitches={board.stitches} full={moment === 'full'} />
          </Animated.View>
          {next && moment !== 'full' ? (
            <Button
              label={t('quests.collect')}
              hint={next.quest.title}
              icon="gift"
              size="big"
              wide
              onPress={() => collectAndShow(next)}
              testID="collect"
            />
          ) : moment ? (
            // as high as the button: nothing slides away while a button is sewn on, and a full card gets its feast
            <View style={styles.did}>
              <Icon name="sign-check" size={34} color={colours.good} />
              <Words kind="buttonBig" color="good">
                {t('common.button.done')}
              </Words>
            </View>
          ) : null}
        </>
      }
    >
      <View ref={guide.window} collapsable={false} style={styles.window}>
        <Scroller ref={guide.list} {...both(scrolls, same)} showsVerticalScrollIndicator={false}>
          <View ref={guide.content} collapsable={false} style={styles.content}>
            {board.finished || low ? null : (
              <Words color="soft" align="center">
                {t('quests.waiting')}
              </Words>
            )}
            {cards(board.own)}
            {cards(board.pair)}
            {board.finished ? (
              <Animated.View
                ref={guide.card(FINISHED)}
                layout={GLIDE}
                // Wick comes when the last card has become small, and his place is free
                {...(hung ? { entering: FadeIn.delay(DURATION.normal).duration(DURATION.normal) } : {})}
                style={styles.finished}
              >
                <Speaker face="happy" text={t('quests.allDone')} />
              </Animated.View>
            ) : null}
            {board.family.length ? (
              <Animated.View layout={GLIDE} style={styles.heading}>
                <Words kind="heading">{t('quests.family')}</Words>
              </Animated.View>
            ) : null}
            {cards(board.family)}
            {board.family.length && nav.has('family') ? (
              <Button
                label={t('quests.table')}
                icon="tab-family"
                kind="quiet"
                onPress={() => nav.reset('family')}
                testID="family"
              />
            ) : null}
            {festival && nav.has('festival') ? (
              <Rows>
                <Row
                  icon={iconOr(festival.theme.icon, 'sun')}
                  title={festival.name}
                  onPress={() => nav.push('festival')}
                  testID="festival"
                />
              </Rows>
            ) : null}
          </View>
        </Scroller>
        <SoftEdges above={above} below={below} />
      </View>
    </Page>
  );
}

const FINISHED = 'finished';
/** What wants to be seen now: the next one that rings, or the good end. In a timer the state of the last drawing is too old. */
function eyesOn(): string | undefined {
  const { player, content } = useGame.getState();
  const { next, finished } = boardOf(player, content);
  return next?.quest.id ?? (finished ? FINISHED : undefined);
}

const styles = StyleSheet.create({
  // the shadows of the cards need the edge of the sheet, and what scrolls away goes under the title
  window: { flex: 1, marginTop: -SPACE.normal, marginHorizontal: -SPACE.normal },
  content: {
    width: '100%',
    // as wide as the footer of a page
    maxWidth: READING_WIDTH + 2 * SPACE.normal,
    alignSelf: 'center',
    paddingHorizontal: SPACE.normal,
    paddingTop: SPACE.small,
    paddingBottom: SPACE.normal,
    gap: SPACE.medium,
  },
  // belongs to the card: its tag sticks out, and wants to be seen as well
  forTwo: { paddingTop: SPACE.small },
  heading: { marginTop: SPACE.small },
  did: {
    minHeight: TOUCH_BIG,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.small,
  },
  finished: { marginVertical: SPACE.small },
});
