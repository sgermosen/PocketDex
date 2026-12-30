import { StyleSheet, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import type { Met } from '../../ui/index.ts';
import { Card, GoalRow, Heard, inSentences, progressOf, Rewards, rewardOf, SPACE, useText } from '../../ui/index.ts';
import type { Task } from './poster.ts';

export interface TaskCardProps {
  task: Task;
  /** Its presents are on their way to the top. They leave their room behind, so that nothing moves under the finger. */
  leaving: boolean;
  onCollect: () => void;
}

/** The task that was chosen on the path: what there is to do, how far it is, and what it brings. A full one is collected with a touch. */
export function TaskCard({ task, leaving, onCollect }: TaskCardProps) {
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
      title={quest.title}
      words={quest.text}
      ringing={status === 'full'}
      style={styles.goal}
    />
  );
  const rewards = <Rewards grants={quest.rewards} content={content} met={met} size={32} style={styles.presents} />;
  if (status === 'full')
    return (
      <Card
        look="felt"
        onPress={onCollect}
        label={inSentences([quest.title, t('common.button.done'), ...presents, t('quests.collect')])}
        style={styles.card}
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
      <Card style={styles.card} testID={`card-${quest.id}`}>
        {goal}
        {leaving ? <View style={styles.gone}>{rewards}</View> : done ? null : rewards}
      </Card>
    </Heard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: SPACE.medium },
  goal: { alignItems: 'flex-start' },
  presents: { justifyContent: 'flex-end' },
  gone: { opacity: 0 },
});
