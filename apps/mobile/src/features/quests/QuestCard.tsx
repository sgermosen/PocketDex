import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import {
  Card,
  GoalPatch,
  GoalRow,
  IconButton,
  inSentences,
  progressOf,
  Rewards,
  rewardOf,
  SPACE,
  Tag,
  TOUCH,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { Entry } from './board.ts';
import { Heard } from './Heard.tsx';

export interface QuestCardProps {
  entry: Entry;
  onCollect: () => void;
  onSwap: () => void;
}

/** One quest. Open: what to do, and what it brings. Ringing: a touch collects it. Collected: one quiet line in the same place. */
export function QuestCard({ entry, onCollect, onSwap }: QuestCardProps) {
  const t = useText();
  const { leftHanded } = useTheme();
  const { width } = useWindowDimensions();
  const content = useGame((g) => g.content);
  const { quest, state, look } = entry;

  if (look === 'done') {
    const words = inSentences([quest.title, t('common.button.done')]);
    return (
      <Heard text={words}>
        <View
          style={styles.done}
          accessible
          accessibilityRole="text"
          accessibilityLabel={words}
          testID={`quest-${quest.id}`}
        >
          <GoalPatch goal={state.objective} content={content} size={40} met quiet />
          <Words kind="strong" color="soft" style={styles.name}>
            {quest.title}
          </Words>
        </View>
      </Heard>
    );
  }

  const forTwo =
    quest.tier === 'together' ? (
      <View style={styles.forTwo}>
        <Tag icon="hand-in-hand" label={t('quests.forTwo')} />
      </View>
    ) : null;

  if (look === 'ringing')
    return (
      <Card
        look="felt"
        onPress={onCollect}
        label={inSentences([
          quest.title,
          t('common.button.done'),
          ...quest.rewards.map((grant) => rewardOf(grant, content, t).label),
          t('quests.collect'),
        ])}
        style={styles.card}
        testID={`quest-${quest.id}`}
      >
        {forTwo}
        <GoalRow
          goal={state.objective}
          have={entry.have}
          content={content}
          title={quest.title}
          words={quest.text}
          ringing
          style={styles.goal}
        />
        <View style={styles.foot}>
          <View style={styles.corner} />
          <Rewards grants={quest.rewards} content={content} size={28} style={styles.presents} />
        </View>
      </Card>
    );

  const arrow = entry.swap ? (
    <IconButton
      icon="sign-swap"
      label={t('quests.swap.label', { quest: quest.title })}
      onPress={onSwap}
      feeling={null}
      style={styles.arrow}
      testID={`swap-${quest.id}`}
    />
  ) : null;
  /** Below the picture: at the left thumb, and on a small phone, where the presents need the right side. */
  const below = leftHanded || width < NARROW;
  return (
    <Card style={styles.card} testID={`quest-${quest.id}`}>
      {forTwo}
      <Told entry={entry} />
      <View style={styles.foot}>
        <View style={styles.corner}>{below ? arrow : null}</View>
        <Heard
          text={inSentences([t.list(quest.rewards.map((grant) => rewardOf(grant, content, t).label))])}
          style={styles.presents}
        >
          <Rewards grants={quest.rewards} content={content} size={28} />
        </Heard>
        {below ? null : arrow}
      </View>
    </Card>
  );
}

/** Narrower phones, and many are 360 points wide, have no room for an arrow beside two presents. */
const NARROW = 375;

/** How long the picture answers a touch. */
const ANSWER_MS = 900;

function Told({ entry: { quest, state, have } }: { entry: Entry }) {
  const t = useText();
  const content = useGame((g) => g.content);
  const [answers, setAnswers] = useState(false);
  useEffect(() => {
    if (!answers) return;
    const timer = setTimeout(() => setAnswers(false), ANSWER_MS);
    return () => clearTimeout(timer);
  }, [answers]);
  return (
    <Heard
      text={inSentences([quest.title, quest.text, progressOf(state.objective, have, t).text])}
      onHear={() => setAnswers(true)}
    >
      <GoalRow
        goal={state.objective}
        have={have}
        content={content}
        title={quest.title}
        words={quest.text}
        ringing={answers}
        style={styles.goal}
      />
    </Heard>
  );
}

/** Width of the picture of a goal: what stands below it is in the same column. */
const PICTURE = 64;

const styles = StyleSheet.create({
  card: { padding: 14, gap: SPACE.small },
  goal: { alignItems: 'flex-start' },
  foot: { flexDirection: 'row', alignItems: 'flex-end', gap: SPACE.medium },
  corner: { width: PICTURE, alignItems: 'center' },
  // reaches up beside the last line of the goal, where nothing is written: the card stays as low as its words
  arrow: { marginTop: -(TOUCH - 34) },
  presents: { flex: 1 },
  forTwo: { position: 'absolute', top: -SPACE.normal, right: SPACE.normal },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium,
    paddingVertical: SPACE.hair,
    paddingHorizontal: 14,
  },
  name: { flex: 1 },
});
