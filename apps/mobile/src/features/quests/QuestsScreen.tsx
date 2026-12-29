import type { GameEvent } from '@game/core';
import { activeEvents } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FlipInEasyX, LinearTransition } from 'react-native-reanimated';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import {
  alpha,
  ask,
  Button,
  colours,
  DURATION,
  feel,
  GoalPatch,
  hush,
  Icon,
  iconOr,
  inSentences,
  Page,
  READING_WIDTH,
  Row,
  Rows,
  rewardOf,
  ScreenHeader,
  SPACE,
  TOUCH_BIG,
  useText,
  useTheme,
  Wick,
  Words,
} from '../../ui/index.ts';
import { ButtonCard } from './ButtonCard.tsx';
import type { Entry } from './board.ts';
import { boardOf } from './board.ts';
import { QuestCard } from './QuestCard.tsx';
import { useGuide } from './use-guide.ts';

/** Every reward has its moment, a full button card has a longer one. */
const MOMENT_MS = 1_000;
const FULL_MS = 1_900;
/** The sheet has slid in, now the eye can be led. */
const ARRIVED_MS = 450;
const GLIDE = LinearTransition.duration(DURATION.normal);

export function QuestsScreen() {
  const t = useText();
  const { calm } = useTheme();
  const quests = useGame((g) => g.player.quests);
  const day = useGame((g) => g.player.day);
  const content = useGame((g) => g.content);
  const board = useMemo(() => boardOf({ quests, day }, content), [quests, day, content]);
  const [festival] = activeEvents(content, { now: services.clock.now(), tz: services.clock.tz() });
  const guide = useGuide();
  const [moment, setMoment] = useState<'one' | 'full' | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** What hangs there from the beginning comes in with the sheet. Only what is put up later turns over. */
  const [hung, setHung] = useState(false);

  const { show } = guide;
  useEffect(() => {
    setHung(true);
    timer.current = setTimeout(() => show(eyesOn()), ARRIVED_MS);
    return () => {
      clearTimeout(timer.current);
      setHung(false);
      setMoment(null);
      hush();
    };
  }, [show]);

  /** Collected by a touch, or handed over because the board has changed. */
  function celebrate(events: readonly GameEvent[]): void {
    const claimed = events.filter((event) => event.type === 'quest.claimed');
    if (!claimed.length) return;
    const presents = claimed.flatMap(({ grants, bonus }) => [...grants, ...(bonus ?? [])]);
    AccessibilityInfo.announceForAccessibility(
      inSentences([t('common.button.done'), t.list(presents.map((grant) => rewardOf(grant, content, t).label))]),
    );
    const full = claimed.some(({ bonus }) => bonus);
    setMoment(full ? 'full' : 'one');
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => {
        setMoment(null);
        show(eyesOn());
      },
      full ? FULL_MS : MOMENT_MS,
    );
  }

  function collect({ quest }: Entry): void {
    const result = useGame.getState().run({ type: 'quest.claim', id: quest.id });
    // the board has changed under the finger, and shows it already
    if (!result.ok) return feel.softNo();
    show(quest.id);
    celebrate(result.events);
  }

  async function swap({ quest, state }: Entry): Promise<void> {
    if (state.progress > 0) {
      feel.tap();
      const sure = await ask({
        title: t('quests.swap.title'),
        text: t('quests.swap.text'),
        picture: <GoalPatch goal={state.objective} content={content} size={96} />,
        yes: { label: t('quests.swap.yes'), icon: 'sign-swap' },
        no: true,
      });
      if (!sure) return;
    }
    const result = useGame.getState().run({ type: 'quest.swap', id: quest.id });
    if (!result.ok) return feel.softNo();
    feel.page();
    celebrate(result.events);
  }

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
          <QuestCard entry={entry} onCollect={() => collect(entry)} onSwap={() => void swap(entry)} />
        </Animated.View>
      );
    });

  const { next } = board;
  return (
    <Page
      scroll={false}
      footer={
        <>
          <View style={styles.fade} />
          <Animated.View layout={GLIDE}>
            <ButtonCard stitches={board.stitches} full={moment === 'full'} />
          </Animated.View>
          {next ? (
            <Button
              label={t('quests.collect')}
              hint={next.quest.title}
              icon="gift"
              size="big"
              wide
              onPress={() => collect(next)}
              testID="collect"
            />
          ) : moment ? (
            // keeps the place for as long as a button is sewn on: nothing slides away under the eyes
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
      <View ref={guide.window} collapsable={false} style={styles.list}>
        <ScrollView {...guide.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ScreenHeader title={t('home.side.quests')} icon="quests" onBack={nav.back} backSign="close" />
          {board.finished ? null : (
            <Words color="soft" align="center">
              {t('quests.waiting')}
            </Words>
          )}
          {cards(board.own)}
          {cards(board.pair)}
          {board.finished ? (
            <Animated.View ref={guide.card(FINISHED)} layout={GLIDE} style={styles.finished}>
              <Wick size={64} />
              <Words kind="strong" style={styles.words}>
                {t('quests.allDone')}
              </Words>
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
        </ScrollView>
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
  // the shadows of the cards need the edge of the sheet
  list: { flex: 1, marginHorizontal: -SPACE.normal },
  content: {
    width: '100%',
    // as wide as the footer of a page
    maxWidth: READING_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: SPACE.normal,
    paddingBottom: SPACE.normal,
    gap: SPACE.medium,
  },
  /** The list runs out softly below the button card instead of being cut off. */
  fade: {
    position: 'absolute',
    top: -SPACE.large,
    left: 0,
    right: 0,
    height: SPACE.large,
    pointerEvents: 'none',
    backgroundImage: `linear-gradient(to bottom, ${alpha(colours.paper, 0)}, ${colours.paper})`,
  },
  forTwo: { marginTop: SPACE.small },
  heading: { marginTop: SPACE.small },
  did: {
    minHeight: TOUCH_BIG,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.small,
  },
  finished: { flexDirection: 'row', alignItems: 'center', gap: SPACE.normal, padding: SPACE.medium },
  words: { flex: 1 },
});
