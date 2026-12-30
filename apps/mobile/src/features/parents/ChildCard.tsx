import type { ReportDay } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { Card, colours, Icon, KeeperMedallion, SPACE, useText, Words } from '../../ui/index.ts';
import { todayText } from './report.ts';
import type { Person } from './use-days.ts';

export interface ChildCardProps {
  person: Person;
  /** null = not known (yet). */
  days: readonly ReportDay[] | null;
  loading: boolean;
  question: string | null;
  /** To the report of this child. */
  onPress?: () => void;
}

/** One child on one card: the face, the day in one line, and something to ask before the light goes out. */
export function ChildCard({ person, days, loading, question, onPress }: ChildCardProps) {
  const t = useText();
  const name = t.nickname(person.nickname);
  const day = days?.at(-1);
  const numbers = day ? todayText(t, day) : loading ? t('common.network.loading') : null;
  const talks = day && day.talks > 0 ? t('parents.talks', { count: day.talks }) : null;
  const said = [name, numbers, talks, question && t('parents.tonightIs', { question })].filter(Boolean).join('. ');

  const inside = (
    <>
      <View style={styles.top}>
        <KeeperMedallion avatar={person.avatar} size={72} label={name} />
        <View style={styles.words}>
          <Words kind="heading">{name}</Words>
          {numbers ? (
            <Words kind="strong" color={day ? 'ink' : 'soft'}>
              {numbers}
            </Words>
          ) : null}
          {talks ? (
            <View style={styles.talks}>
              <Icon name="talk" size={24} />
              <Words kind="label" color="soft" style={styles.grow}>
                {talks}
              </Words>
            </View>
          ) : null}
        </View>
        {onPress ? <Icon name="sign-next" size={22} color={colours.inkSoft} /> : null}
      </View>
      {question ? (
        <View style={styles.tonight}>
          <Icon name="moon" size={34} />
          <View style={styles.words}>
            <Words kind="label" color="soft">
              {t('parents.tonight')}
            </Words>
            <Words>{question}</Words>
          </View>
        </View>
      ) : null}
    </>
  );
  const testID = `child-${person.playerId}`;
  return onPress ? (
    <Card label={said} onPress={onPress} style={styles.card} testID={testID}>
      {inside}
    </Card>
  ) : (
    <View accessible accessibilityRole="text" accessibilityLabel={said} testID={testID}>
      <Card style={styles.card}>{inside}</Card>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACE.medium },
  top: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, gap: 2 },
  grow: { flex: 1 },
  talks: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // as wide as the face above it, so that both columns of words begin at the same line
  tonight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium + (72 - 34) / 2,
    paddingLeft: (72 - 34) / 2,
    paddingTop: SPACE.medium,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: colours.paperEdge,
  },
});
