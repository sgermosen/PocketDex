/** Day by day what is behind the first row. What we want has a colour; everything else is grey, also the minutes. */
import { DayChartCard } from '../../charts/chart-card.tsx';
import type { Series } from '../../charts/day-chart.tsx';
import { number, short } from '../../lib/format.ts';
import { Card } from '../../ui/card.tsx';
import type { Day, Period, Reading } from './numbers.ts';
import { average, columnsOf } from './numbers.ts';
import { t } from './texts.ts';

const WANTED = 'var(--chart-1)';
const QUIET = 'var(--chart-quiet)';

export const OutingCards = ({ period }: { period: Period }) => (
  <>
    <Outings period={period} title={t.endedTitle} kind="campfires" wanted={t.atCampfire} others={t.byThemselves} />
    <Outings period={period} title={t.begunTitle} kind="outingsTogether" wanted={t.begunAsTwo} others={t.begunAlone} />
    <Minutes period={period} />
  </>
);

/** How many outings of a day were as we want them, below, and how many were not. */
function Outings({
  period: { days },
  title,
  kind,
  wanted,
  others,
}: {
  period: Period;
  title: string;
  kind: 'campfires' | 'outingsTogether';
  wanted: string;
  others: string;
}) {
  const read: Reading = (day) => day[kind];
  const readOthers = ({ ended, [kind]: some }: Day) => (ended === null || some === null ? null : ended - some);
  const [some, all] = [average(days, read), average(days, (day) => day.ended)];
  return (
    <GuardedCard
      title={title}
      days={days}
      figure={some === null || all === null ? null : [number(some), t.ofEach(number(all))]}
      parts={[
        { label: wanted, color: WANTED, read },
        { label: others, color: QUIET, read: readOthers },
      ]}
    />
  );
}

/** Without an arrow, because more of them are nothing to be glad about. */
function Minutes({ period: { days } }: { period: Period }) {
  const read: Reading = (day) => day.screenMinutes;
  const each = average(days, read);
  return (
    <GuardedCard
      title={t.minutesTitle}
      text={t.minutesText}
      days={days}
      figure={each === null ? null : [number(each), t.each]}
      parts={[{ label: '', color: QUIET, read }]}
    />
  );
}

/** About a day on which only a few families were out the server says nothing. */
function GuardedCard({
  title,
  text,
  days,
  figure,
  parts,
}: {
  title: string;
  text?: string;
  days: readonly Day[];
  figure: readonly [value: string, what: string] | null;
  parts: ReadonlyArray<Omit<Series, 'values'> & { read: Reading }>;
}) {
  if (!figure)
    return (
      <Card title={title}>
        <p className="too-few">{t.tooFew}</p>
      </Card>
    );
  // a week is an average as well. As a sum it would look like a quiet one when some of its days are not known
  const columns = parts.map(({ read, ...part }) => ({
    ...part,
    ...columnsOf(days, (group) => average(group, read), t.weekEach),
  }));
  const { places, weekly } = columns[0]!;
  const hasGaps = days.some((day) => parts.some(({ read }) => read(day) === null));
  return (
    <DayChartCard
      title={title}
      text={[text, hasGaps && t.fewDays].filter(Boolean).join(' ')}
      label={title}
      kind="columns"
      height={168}
      firstColumn={weekly ? t.week : t.day}
      figure={
        <>
          {figure[0]} <small>{figure[1]}</small>
        </>
      }
      places={places}
      series={columns}
      format={number}
      formatAxis={short}
      empty={t.fewThatDay}
    />
  );
}
