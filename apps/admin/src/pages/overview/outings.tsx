/** Day by day what is behind the first row. What we want has a colour; everything else is grey, also the minutes. */
import { averaged } from '../../lib/format.ts';
import { ColumnCard, one } from './column-card.tsx';
import type { Period } from './numbers.ts';
import { average } from './numbers.ts';
import { t } from './texts.ts';

const WANTED = 'var(--chart-1)';
const QUIET = 'var(--chart-quiet)';

export const OutingCards = ({ period }: { period: Period }) => (
  <>
    <Outings period={period} title={t.endedTitle} kind="campfires" wanted={t.atCampfire} others={t.byThemselves} />
    <Outings period={period} title={t.begunTitle} kind="outingsTogether" wanted={t.begunAsTwo} others={t.begunAlone} />
    {/* without an arrow, because more of them are nothing to be glad about */}
    <ColumnCard
      period={period}
      title={t.minutesTitle}
      text={t.minutesText}
      parts={one((day) => day.screenMinutes, QUIET)}
    />
  </>
);

/** How many outings of a day were as we want them, below, and how many were not. */
function Outings({
  period,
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
  return (
    <ColumnCard
      period={period}
      title={title}
      what={t.ofEach(averaged(average(period.days, (day) => day.ended) ?? 0))}
      parts={[
        { label: wanted, color: WANTED, read: (day) => day[kind] },
        {
          label: others,
          color: QUIET,
          read: ({ ended, [kind]: some }) => (ended === null || some === null ? null : ended - some),
        },
      ]}
    />
  );
}
