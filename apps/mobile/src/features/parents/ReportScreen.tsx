import type { ReportDay } from '@game/core';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useSession } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Card,
  colours,
  Icon,
  KeeperMedallion,
  Page,
  PeoplePicker,
  Row,
  Rows,
  Segmented,
  SPACE,
  useText,
  Words,
} from '../../ui/index.ts';
import { Bars } from './Bars.tsx';
import { newsOf, reasonOf } from './doors.ts';
import { NewsCard, NoNumbers } from './News.tsx';
import type { Measure, Span } from './report.ts';
import { hint, isEmpty, SPAN, sums } from './report.ts';
import type { Person } from './use-days.ts';
import { choose, useChosen, useFamily } from './use-days.ts';

/** One player and the last days in plain numbers. No marks, no goals, and nobody is compared with anybody. */
export function ReportScreen() {
  const t = useText();
  const { fontScale } = useWindowDimensions();
  const family = useFamily();
  const reason = reasonOf(newsOf(useSession()));
  const person = useChosen(family.people);
  const [span, setSpan] = useState<Span>('week');
  const days = family.daysOf(person.playerId);
  const guest = family.holder === 'guest';

  return (
    <Page title={t('parents.report.title')} ground="paper" onBack={nav.back} testID="report">
      {family.people.length > 1 ? (
        <PeoplePicker
          people={family.people}
          value={person.playerId}
          onChange={choose}
          label={t('parents.report.who')}
          testID="report-who"
        />
      ) : (
        <Alone person={person} />
      )}

      {family.state !== 'problem' ? null : reason ? (
        <NewsCard news={reason} />
      ) : (
        <NoNumbers again={family.again} old={days !== null} />
      )}

      {!days ? (
        family.state === 'loading' ? (
          <Words align="center" color="soft">
            {t('common.network.loading')}
          </Words>
        ) : null
      ) : guest ? (
        <>
          {days.every(isEmpty) ? (
            <Quiet words={t('parents.report.hint.restDay')} />
          ) : (
            <Card style={styles.card}>
              <Words kind="heading" align="center">
                {t('parents.report.today')}
              </Words>
              <Numbers days={days} />
            </Card>
          )}
          <Rows>
            <Row
              icon="calendar"
              title={t('parents.report.guest')}
              onPress={nav.has('account') ? () => nav.push('account', { step: 'register' }) : undefined}
              testID="report-guest"
            />
          </Rows>
        </>
      ) : (
        <Days key={person.playerId} days={days} now={family.now} span={span} onSpan={setSpan} />
      )}

      <View style={styles.nobody}>
        <Icon name="sign-lock" size={22} color={colours.inkSoft} />
        {/* two short sentences on two lines, on every phone */}
        <Words kind="label" color="soft" style={{ flexShrink: 1, maxWidth: 225 * Math.min(fontScale, 1.5) }}>
          {t('parents.report.nobodyKnows')}
        </Words>
      </View>
    </Page>
  );
}

const MEASURES: readonly Measure[] = ['meters', 'minutes', 'talks'];

interface DaysProps {
  days: readonly ReportDay[];
  now: string;
  span: Span;
  onSpan(span: Span): void;
}
function Days({ days: all, now, span, onSpan }: DaysProps) {
  const t = useText();
  const [measure, setMeasure] = useState<Measure>('meters');
  const days = all.slice(-SPAN[span]);
  const idea = hint(days);
  const words =
    idea === 'rest'
      ? t(span === 'week' ? 'parents.report.hint.restWeek' : 'parents.report.hint.restMonth')
      : t(`parents.report.hint.${idea}`);
  return (
    <>
      <Segmented
        label={t('parents.report.span')}
        choices={[
          { id: 'week', label: t('parents.report.week') },
          { id: 'month', label: t('parents.report.month') },
        ]}
        value={span}
        onChange={onSpan}
      />
      {days.every(isEmpty) ? (
        <Quiet words={words} />
      ) : (
        <>
          <Card style={styles.card}>
            <Numbers days={days} />
          </Card>
          <Card style={styles.card}>
            <Segmented
              label={t('parents.report.show')}
              choices={MEASURES.map((id) => ({ id, label: t(`parents.report.measure.${id}`) }))}
              value={measure}
              onChange={setMeasure}
            />
            <Bars days={days} now={now} measure={measure} />
          </Card>
          <View style={styles.hint} testID="hint">
            <Icon name="parents" size={40} />
            <Words style={styles.grow}>{words}</Words>
          </View>
        </>
      )}
    </>
  );
}

/** Nothing happened. Four zeros and a picture without bars would look like a reproach. */
function Quiet({ words }: { words: string }) {
  return (
    <Card style={styles.quiet} testID="hint">
      <Icon name="parents" size={92} />
      <Words kind="heading" align="center">
        {words}
      </Words>
    </Card>
  );
}

/** Four plain numbers, two by two. */
function Numbers({ days }: { days: readonly ReportDay[] }) {
  const t = useText();
  const { meters, minutes, purified, talks } = sums(days);
  return (
    <View style={styles.numbers}>
      <Plain icon="steps" value={t.distance(meters)} text={t('parents.report.meters')} />
      <Plain icon="lantern" value={t.minutes(minutes)} text={t('parents.report.minutes')} />
      <Plain icon="tab-album" value={t.number(purified)} text={t('parents.report.purified', { count: purified })} />
      <Plain icon="talk" value={t.number(talks)} text={t('parents.report.talks', { count: talks })} />
    </View>
  );
}
/** "12 h 34 min" has to fit beside its picture on the narrowest phone. */
const NARROW = 360;
/** Points for letters of the normal size. Below that "Brumigos" does not fit into half a card, and every number gets a line of its own. */
const TWO = 250;
function Plain({ icon, value, text }: { icon: IconName; value: string; text: string }) {
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < NARROW;
  return (
    <View
      style={[styles.number, narrow && styles.close, width / fontScale < TWO && styles.whole]}
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${value} ${text}`}
    >
      <Icon name={icon} size={narrow ? 28 : 36} />
      <View style={styles.grow}>
        <Words kind="number" style={[!narrow && styles.big]} lines={1}>
          {value}
        </Words>
        <Words kind="label" color="soft">
          {text}
        </Words>
      </View>
    </View>
  );
}

/** Nobody to choose from: whose days these are. */
function Alone({ person }: { person: Person }) {
  const t = useText();
  const name = t.nickname(person.nickname);
  return (
    <View style={styles.alone}>
      <KeeperMedallion avatar={person.avatar} size={96} label={name} />
      <Words kind="heading" align="center">
        {name}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACE.normal },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', rowGap: SPACE.normal, columnGap: SPACE.small },
  number: { flexBasis: '46%', flexGrow: 1, flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.small },
  close: { gap: 6 },
  whole: { flexBasis: '100%', alignItems: 'center' },
  big: { fontSize: 23, lineHeight: 28 },
  grow: { flex: 1, minWidth: 0 },
  quiet: { alignItems: 'center', gap: SPACE.medium, paddingVertical: SPACE.large },
  hint: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium, paddingHorizontal: SPACE.small },
  nobody: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.small },
  alone: { alignItems: 'center', gap: SPACE.small },
});
