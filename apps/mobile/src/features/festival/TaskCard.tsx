import { StyleSheet, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import type { Met } from '../../ui/index.ts';
import { Card, GoalRow, Heard, inSentences, progressOf, rewardOf, SPACE, useText } from '../../ui/index.ts';
import { Presents } from './Presents.tsx';
import type { Task } from './poster.ts';
import { tied } from './tied.ts';

export interface TaskCardProps {
  task: Task;
  /** The presents have room beside the words. */
  wide: boolean;
  /** Its presents are on their way to the top. They leave their room behind, so that nothing moves under the finger. */
  leaving: boolean;
  onCollect: () => void;
}

/** The task that was chosen on the path: what there is to do, how far it is, and what it brings. A full one is collected with a touch. */
export function TaskCard({ task, wide, leaving, onCollect }: TaskCardProps) {
  const t = useText();
  const content = useGame((g) => g.content);
  const album = useGame((g) => g.player.album);
  const { quest, state, have, status } = task;
  const met: Met = (id) => !!album[id]?.purified;
  const presents = quest.rewards.map((grant) => rewardOf(grant, content, t, met).label);
  const goal = (
    <GoalRow
      goal={state.objective}
      have={have}
      content={content}
      title={tied(quest.title)}
      words={tied(quest.text)}
      ringing={status === 'full'}
      style={[styles.goal, wide && styles.beside]}
    />
  );
  const rewards = (
    <View style={[wide && styles.half, leaving && styles.gone]}>
      <Presents grants={quest.rewards} met={met} />
    </View>
  );
  const card = [styles.card, wide && styles.wide];
  if (status === 'full')
    return (
      <Card
        look="felt"
        onPress={onCollect}
        label={inSentences([quest.title, t('common.button.done'), ...presents, t('quests.collect')])}
        style={card}
        testID={`card-${quest.id}`}
      >
        {goal}
        {rewards}
      </Card>
    );
  const done = status === 'collected';
  return (
    <Heard
      text={inSentences([
        quest.title,
        quest.text,
        done ? t('common.button.done') : progressOf(state.objective, have, t).text,
        done ? undefined : t.list(presents),
      ])}
    >
      <Card style={card} testID={`card-${quest.id}`}>
        {goal}
        {done && !leaving ? null : rewards}
      </Card>
    </Heard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: SPACE.medium },
  wide: { flexDirection: 'row', alignItems: 'center', gap: SPACE.normal },
  goal: { alignItems: 'flex-start' },
  beside: { flex: 1 },
  // the words need the other one
  half: { maxWidth: '50%' },
  gone: { opacity: 0 },
});
