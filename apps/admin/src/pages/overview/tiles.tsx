/** The period in four numbers, each compared with the one before, and the running day on a line of its own. */
import { Sparkline } from '../../charts/small.tsx';
import { averaged, kilometres, money, moneyShort, number, percent, plural } from '../../lib/format.ts';
import { Icon } from '../../ui/icon.tsx';
import type { Figure, Period } from './numbers.ts';
import { figureOf } from './numbers.ts';
import { t } from './texts.ts';
import { TooFew } from './too-few.tsx';

export const Tiles = ({ period }: { period: Period }) => (
  <div className="grid tiles">
    <Tile
      label={t.activeFamilies}
      figure={figureOf(period, (day) => day.activeFamilies, 'average')}
      format={averaged}
    />
    <Tile label={t.newFamilies} figure={figureOf(period, (day) => day.newFamilies, 'sum')} format={number} />
    <Tile label={t.kilometres} figure={figureOf(period, (day) => day.kilometres, 'average')} format={kilometres} />
    <Tile label={t.revenue} figure={figureOf(period, (day) => day.revenueCents, 'sum')} format={moneyShort} />
  </div>
);

function Tile({ label, figure, format }: { label: string; figure: Figure; format: (value: number) => string }) {
  const { value, change, before } = figure;
  const rounded = Math.round((change ?? 0) * 100);
  if (value === null)
    return (
      <section className="card tile">
        <h2>{label}</h2>
        <TooFew />
      </section>
    );
  return (
    <section className="card tile">
      <h2>{label}</h2>
      <div className="tile-row">
        <p className="tile-value">{format(value)}</p>
        <Sparkline values={figure.values} />
      </div>
      <p className="tile-change">
        {before === null && t.noBefore}
        {before !== null && rounded === 0 && t.same(format(before))}
        {before !== null && rounded !== 0 && (
          <>
            <strong data-up={rounded > 0}>
              <Icon name={rounded > 0 ? 'arrowUp' : 'arrowDown'} size={15} weight={2.4} />
              {percent(Math.abs(rounded) / 100)} {rounded > 0 ? t.more : t.less}
            </strong>{' '}
            {t.from(format(before))}
          </>
        )}
      </p>
    </section>
  );
}

export function TodayLine({ period: { today, before }, length }: { period: Period; length: number }) {
  if (!today) return null;
  const { activeFamilies, kilometres: far, purified, revenueCents } = today;
  return (
    <p className="today-line">
      <strong>{t.today}</strong>
      <span>{plural(activeFamilies, 'family', 'families')}</span>
      {far === null || purified === null ? (
        <span>{t.fewToday}</span>
      ) : (
        <>
          <span>{kilometres(far)}</span>
          <span>
            {number(purified)} {t.helpedToday}
          </span>
        </>
      )}
      <span>{money(revenueCents)}</span>
      {before.length > 0 && <span className="push">{t.against(length)}</span>}
    </p>
  );
}
