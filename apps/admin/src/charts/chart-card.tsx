/** Frame of a chart: what it shows, its sum, a legend, and the same numbers as a table for everybody who prefers that. */
import type { ReactNode } from 'react';
import { useState } from 'react';
import { IconButton } from '../ui/button.tsx';
import { t } from '../ui/texts.ts';
import type { DayChartProps } from './day-chart.tsx';
import { DayChart, isEmpty, written } from './day-chart.tsx';

export function ChartCard({
  title,
  text,
  figure,
  legend,
  table,
  children,
}: {
  title: string;
  text?: string;
  figure?: ReactNode;
  legend?: ReadonlyArray<{ label: string; color: string }>;
  /** Table twin of the chart. */
  table?: ReactNode;
  children: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className="card chart-card">
      <div className="card-head">
        <div className="grow">
          <h2>{title}</h2>
          {text && <p>{text}</p>}
        </div>
        {legend && !asTable && (
          <ul className="chart-legend">
            {legend.map((l) => (
              <li key={l.label}>
                <span className="chart-key" style={{ background: l.color }} />
                {l.label}
              </li>
            ))}
          </ul>
        )}
        {table && (
          <IconButton
            icon={asTable ? 'overview' : 'table'}
            label={asTable ? t.showChart : t.showTable}
            aria-pressed={asTable}
            onClick={() => setAsTable(!asTable)}
          />
        )}
      </div>
      {figure && <p className="chart-figure">{figure}</p>}
      {asTable ? <div className="chart-table">{table}</div> : children}
    </section>
  );
}

/** Numbers of a day chart, newest first. */
export function DayTable({
  label,
  series,
  places,
  format,
  empty,
  first,
}: Pick<DayChartProps, 'label' | 'series' | 'places' | 'format' | 'empty'> & { first: string }) {
  const write = written(format, empty);
  return (
    <table className="table table-small">
      <caption className="visually-hidden">{label}</caption>
      <thead>
        <tr>
          <th scope="col">{first}</th>
          {series.map((s) => (
            <th key={s.label} scope="col" className="cell-number">
              {s.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {places
          .map((place, i) => (
            <tr key={place.long}>
              <td>{place.long}</td>
              {isEmpty(series, i) ? (
                <td className="cell-number" colSpan={series.length}>
                  {write(null)}
                </td>
              ) : (
                series.map((s) => (
                  <td key={s.label} className="cell-number">
                    {write(s.values[i])}
                  </td>
                ))
              )}
            </tr>
          ))
          .reverse()}
      </tbody>
    </table>
  );
}

/** Chart and table twin in one card. */
export function DayChartCard({
  title,
  text,
  figure,
  firstColumn,
  ...chart
}: DayChartProps & {
  title: string;
  text?: string;
  figure?: ReactNode;
  firstColumn: string;
}) {
  // On the first day of the game there is nothing to sum up, and nothing for a table.
  if (!chart.places.length)
    return (
      <ChartCard title={title} {...(text ? { text } : {})}>
        <DayChart {...chart} />
      </ChartCard>
    );
  return (
    <ChartCard
      title={title}
      {...(text ? { text } : {})}
      figure={figure}
      {...(chart.series.length > 1 ? { legend: chart.series } : {})}
      table={
        <DayTable
          label={chart.label}
          series={chart.series}
          places={chart.places}
          format={chart.format}
          {...(chart.empty ? { empty: chart.empty } : {})}
          first={firstColumn}
        />
      }
    >
      <DayChart {...chart} />
    </ChartCard>
  );
}
