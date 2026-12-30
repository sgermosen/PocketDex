/** What lies below the table: the goal of the jar, a letter for the grown-up, and a line that every child may know. */
import type { MemberRole } from '@game/core';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { playOnHere } from '../../state/play-on.ts';
import {
  Button,
  Card,
  colours,
  feel,
  GoalRow,
  Heard,
  Icon,
  inSentences,
  problemText,
  progressOf,
  Rewards,
  rewardOf,
  SPACE,
  TOUCH,
  toSay,
  useText,
  Words,
} from '../../ui/index.ts';
import type { FamilyJar } from './table.ts';
import { LOWEST } from './table.ts';

/** What the jar waits for, what is in it when it is full, or that another one comes by itself. */
export function JarCard({ jar }: { jar: FamilyJar | null }) {
  const t = useText();
  const content = useGame((g) => g.content);
  if (!jar || jar.state.claimed) {
    const words = [jar ? t('family.jar.opened') : '', t('family.jar.next')].filter(Boolean);
    return (
      <Heard text={toSay(...words)}>
        <Card style={styles.next} testID="jar-next">
          {words.map((line, i) => (
            <Words key={line} align="center" {...(i < words.length - 1 ? { kind: 'heading' } : { color: 'soft' })}>
              {line}
            </Words>
          ))}
        </Card>
      </Heard>
    );
  }
  const { quest, state, have, full } = jar;
  if (full) {
    const brings = quest.rewards.map((grant) => rewardOf(grant, content, t).label);
    return (
      <Heard text={inSentences([quest.title, t('family.jar.full'), t.list(brings)])}>
        <Card look="felt" colour={colours.honey} style={styles.full} testID="jar-full">
          <Words kind="heading" align="center">
            {quest.title}
          </Words>
          <Words align="center">{t('family.jar.full')}</Words>
          <Rewards grants={quest.rewards} content={content} size={36} style={styles.rewards} />
        </Card>
      </Heard>
    );
  }
  return (
    <Heard text={inSentences([quest.title, quest.text, progressOf(state.objective, have, t).text])}>
      <Card testID="jar-goal" style={styles.goal}>
        <GoalRow goal={state.objective} have={have} content={content} title={quest.title} words={quest.text} />
      </Card>
    </Heard>
  );
}

/** For a guest: one envelope, and nothing that asks again. */
export function Letter() {
  const t = useText();
  const [title, text] = [t('home.side.letter'), t('family.letter')];
  return (
    <Card
      onPress={() => nav.push('parents')}
      label={inSentences([title, text])}
      style={styles.letter}
      testID="letter"
      look="felt"
      colour={colours.sky}
    >
      <Icon name="envelope" size={58} />
      <View style={styles.words}>
        <Words kind="strong">{title}</Words>
        <Words kind="label" color="soft">
          {text}
        </Words>
      </View>
    </Card>
  );
}

/** The phone is not connected any more, or the family is paused. The table stays, and so does the jar. */
export function Unplugged({ state, role }: { state: 'away' | 'paused'; role: MemberRole | null }) {
  const t = useText();
  const words = state === 'away' ? t('family.away') : problemText(t, 'suspended');
  const way = role === 'kid' ? 'joinFamily' : 'account';
  // on the lowest phones the jar has to look out above it
  const low = useWindowDimensions().height < LOWEST;
  return (
    <Card look="felt" colour={colours.sky} style={[styles.unplugged, low && styles.low]} testID={state}>
      <View style={styles.sentence}>
        <Icon name={state === 'away' ? 'phone-pair' : 'postman'} size={low ? 44 : 56} />
        <Words kind={low ? 'label' : 'strong'} style={styles.words}>
          {words}
        </Words>
      </View>
      {state === 'away' ? (
        <View style={styles.ways}>
          {nav.has(way) ? (
            <Button
              label={t('family.back')}
              icon="sign-again"
              kind="secondary"
              onPress={() => (role === 'kid' ? nav.push('joinFamily') : nav.push('account', { step: 'login' }))}
              testID="back-to-the-table"
            />
          ) : null}
          <Button
            label={t('account.again.playOn')}
            icon="walk"
            kind="quiet"
            onPress={() => void playOnHere()}
            testID="play-on"
          />
        </View>
      ) : null}
    </Card>
  );
}

/** Always there and never in the way: a child knows what its grown-ups can see. */
export function SeenLine() {
  const t = useText();
  const words = t('family.seen');
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={words}
      onPress={() => {
        feel.tap();
        nav.push('legal', { text: 'privacy-for-children' });
      }}
      style={({ pressed }) => [styles.seen, pressed && styles.pressed]}
      testID="seen"
    >
      <Icon name="sign-eye" size={26} color={colours.inkSoft} />
      <Words kind="label" color="soft" style={styles.words}>
        {words}
      </Words>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  goal: { paddingVertical: 14 },
  full: { alignItems: 'center', gap: SPACE.tiny },
  rewards: { justifyContent: 'center', marginTop: SPACE.tiny },
  next: { gap: SPACE.tiny, paddingVertical: SPACE.normal },
  letter: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flexShrink: 1, flexGrow: 1 },
  unplugged: { alignItems: 'center', gap: SPACE.medium },
  low: { gap: SPACE.small, paddingVertical: SPACE.medium },
  // over the inner edge of the card: the second way stands in one line then, and the table keeps its room
  ways: { alignSelf: 'stretch', alignItems: 'center', gap: SPACE.tiny, marginHorizontal: -SPACE.medium },
  sentence: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  seen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium,
    minHeight: TOUCH,
    paddingHorizontal: SPACE.medium,
  },
  pressed: { opacity: 0.6 },
});
