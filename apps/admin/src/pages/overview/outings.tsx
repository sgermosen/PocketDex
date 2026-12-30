/** Day by day what is behind the first row. What we want has a colour; everything else is grey, also the minutes. */
import { DayChartCard } from '../../charts/chart-card.tsx';
import type { Series } from '../../charts/day-chart.tsx';
import { number, short } from '../../lib/format.ts';
import type { Day, Period, Reading } from './numbers.ts';
import { average, columnsOf } from './numbers.ts';
import { t } from './texts.ts';

const WANTED = 'var(--chart-1)';
const QUIET = 'var(--chart-quiet)';

type Kind = 'campfires' | 'outingsTogether';
const withoutThose =
  (kind: Kind): Reading =>
  (day: Day) => {
    const wanted = day[kind];
    return day.ended === null || wanted === null ? null : day.ended - wanted;
  };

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
  kind: Kind;
  wanted: string;
  others: string;
}) {
  const below = columnsOf(days, (day) => day[kind], t.weekOf);
  const above = columnsOf(days, withoutThose(kind), t.weekOf);
  const [some, all] = [average(days, (day) => day[kind]), average(days, (day) => day.ended)];
  return (
    <Guarded
      title={title}
      days={below}
      figure={some !== null && all !== null && [number(some), t.ofEach(number(all))]}
      series={[
        { label: wanted, color: WANTED, values: below.values },
        { label: others, color: QUIET, values: above.values },
      ]}
    />
  );
}

/** Without an arrow, because more of them are nothing to be glad about. */
function Minutes({ period: { days } }: { period: Period }) {
  const minutes = columnsOf(days, (day) => day.screenMinutes, t.weekOf);
  const each = average(days, (day) => day.screenMinutes);
  return (
    <Guarded
      title={t.minutesTitle}
      text={t.minutesText}
      days={minutes}
      figure={each !== null && [number(each), t.each]}
      series={[{ label: '', color: QUIET, values: minutes.values }]}
    />
  );
}

/** A day on which only a few families were out stays empty: the server does not say what they did. */
function Guarded({
  title,
  text,
  days,
  figure,
  series,
}: {
  title: string;
  text?: string;
  days: ReturnType<typeof columnsOf>;
  figure: false | readonly [value: string, what: string];
  series: readonly Series[];
}) {
  const texts = [text, days.values.includes(null) && t.fewDays].filter(Boolean).join(' ');
  return (
    <DayChartCard
      title={title}
      label={title}
      {...(texts ? { text: texts } : {})}
      kind="columns"
      height={168}
      firstColumn={days.weekly ? t.week : t.day}
      figure={
        figure ? (
          <>
            {figure[0]} <small>{figure[1]}</small>
          </>
        ) : (
          t.tooFew
        )
      }
      places={days.places}
      series={series}
      format={number}
      formatAxis={short}
      empty={t.fewThatDay}
    />
  );
}
