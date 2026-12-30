/** One number of each day, or several that add up. */
import { DayChartCard } from '../../charts/chart-card.tsx';
import type { Series } from '../../charts/day-chart.tsx';
import { averaged, short } from '../../lib/format.ts';
import { Card } from '../../ui/card.tsx';
import type { Period, Reading } from './numbers.ts';
import { average, columnsOf } from './numbers.ts';
import { t } from './texts.ts';
import { TooFew, without } from './too-few.tsx';

export type ColumnPart = Omit<Series, 'values'> & { read: Reading };

export const one = (read: Reading, color = 'var(--chart-1)'): ColumnPart[] => [{ label: '', color, read }];

export function ColumnCard({
  period: { days },
  title,
  text = '',
  parts,
  what = t.each,
  format = averaged,
  axis = short,
}: {
  period: Period;
  title: string;
  text?: string;
  /** The first one, at the bottom, is the number of the card. */
  parts: readonly ColumnPart[];
  what?: string;
  format?: (value: number) => string;
  axis?: (value: number) => string;
}) {
  const each = average(days, parts[0]!.read);
  if (each === null)
    return (
      <Card title={title} text={text}>
        <TooFew say={t.fewEachDay} />
      </Card>
    );
  const columns = parts.map(({ read, ...part }) => ({ ...part, ...columnsOf(days, read, t.weekOf) }));
  const { places, weekly } = columns[0]!;
  const silent = days.filter((day) => parts.some(({ read }) => read(day) === null));
  return (
    <DayChartCard
      title={title}
      text={[text, without(silent.length)].filter(Boolean).join(' ')}
      label={title}
      kind="columns"
      height={168}
      firstColumn={weekly ? t.week : t.day}
      figure={
        <>
          {format(each)} <small>{what}</small>
        </>
      }
      places={places}
      series={columns}
      format={format}
      formatAxis={axis}
      empty={t.fewThatDay}
    />
  );
}
