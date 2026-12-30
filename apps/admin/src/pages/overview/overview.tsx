import type { AdminMetrics, Rarity } from '@game/core';
import { dayKey, RARITIES } from '@game/core';
import { useClient } from '../../api/context.tsx';
import { ChartCard, DayChartCard } from '../../charts/chart-card.tsx';
import { PartsBar, RankedBars, Sparkline } from '../../charts/small.tsx';
import { useLoad } from '../../hooks/use-load.ts';
import { hrefOf, setQuery, usePlace } from '../../hooks/use-route.ts';
import { kilometres, money, moneyShort, number, percent, plural, short } from '../../lib/format.ts';
import { RARITY_COLORS, speciesName, title } from '../../lib/names.ts';
import { IconButton } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { Segmented } from '../../ui/field.tsx';
import { Icon } from '../../ui/icon.tsx';
import { PageHead } from '../../ui/page.tsx';
import { LoadView, Skeleton } from '../../ui/states.tsx';
import { Charter } from './charter.tsx';
import { HealthCard } from './health.tsx';
import type { DayNumber, Figure, Period } from './numbers.ts';
import { columnsOf, dayPlaces, figureOf, splitDays } from './numbers.ts';
import { OutingCards } from './outings.tsx';
import { t } from './texts.ts';

type Length = keyof typeof t.periods;
const LENGTHS = Object.entries(t.periods).map(([value, label]) => ({ value: value as Length, label }));

export default function OverviewPage() {
  const client = useClient();
  const { query } = usePlace();
  const length: Length = query.days && query.days in t.periods ? (query.days as Length) : '30';
  const days = Number(length);
  // One more for the running day and as many again to compare with.
  const metrics = useLoad(`metrics-${length}`, (signal) =>
    client.call('GET /admin/api/metrics', { query: { days: String(2 * days + 1) }, signal }),
  );
  const health = useLoad('health', (signal) => client.call('GET /admin/api/health', { signal }));
  return (
    <>
      <PageHead title={t.title} text={t.text}>
        <Segmented label={t.period} value={length} options={LENGTHS} onChange={(value) => setQuery({ days: value })} />
        <IconButton
          icon="refresh"
          label={t.refresh}
          onClick={() => {
            metrics.reload();
            health.reload();
          }}
        />
      </PageHead>
      <div className="grid">
        <HealthCard load={health} />
        <LoadView load={metrics} waiting={<WaitingGrid />}>
          {(data) => <Numbers data={data} length={days} />}
        </LoadView>
      </div>
    </>
  );
}

const WaitingGrid = () => (
  <div className="grid">
    <Skeleton height={276} />
    <div className="grid tiles">
      {[1, 2, 3, 4].map((i) => (
        <Skeleton key={i} height={132} />
      ))}
    </div>
    <div className="grid columns-2">
      {[1, 2, 3, 4].map((i) => (
        <Skeleton key={i} height={330} />
      ))}
    </div>
  </div>
);

function Numbers({ data, length }: { data: AdminMetrics; length: number }) {
  const period = splitDays(data.days, length, dayKey({ now: Date.now(), tz: 0 }));
  const families = figureOf(period, 'activeFamilies', 'average');
  const players = figureOf(period, 'activePlayers', 'average');
  const places = dayPlaces(period.days);
  return (
    <div className="grid">
      <Charter charter={data.charter} />
      <div className="grid tiles">
        <Tile label={t.activeFamilies} figure={families} format={number} />
        <Tile label={t.newFamilies} figure={figureOf(period, 'newFamilies', 'sum')} format={number} />
        <Tile label={t.kilometres} figure={figureOf(period, 'kilometres', 'sum')} format={kilometres} />
        <Tile label={t.revenue} figure={figureOf(period, 'revenueCents', 'sum')} format={moneyShort} />
      </div>
      {period.today && (
        <p className="today-line">
          <strong>{t.today}</strong>
          <span>{plural(period.today.activeFamilies, 'family', 'families')}</span>
          <span>{kilometres(period.today.kilometres)}</span>
          <span>
            {number(period.today.purified)} {t.helpedToday}
          </span>
          <span>{money(period.today.revenueCents)}</span>
          {period.before.length > 0 && <span className="push">{t.against(length)}</span>}
        </p>
      )}

      <div className="grid lead-row">
        <DayChartCard
          title={t.activeTitle}
          text={t.activeText}
          kind="lines"
          label={t.activeTitle}
          firstColumn={t.day}
          height={262}
          places={places}
          format={number}
          formatAxis={short}
          series={[
            { label: t.players, color: 'var(--chart-1)', values: players.values },
            { label: t.families, color: 'var(--chart-2)', values: families.values },
          ]}
        />
        <Together share={data.playedTogetherShare} />
      </div>

      <div className="grid columns-3">
        <OutingCards period={period} />
        <ColumnCard period={period} name="kilometres" title={t.walkedTitle} format={kilometres} axis={short} />
        <ColumnCard period={period} name="newFamilies" title={t.newTitle} format={number} axis={short} />
        <ColumnCard period={period} name="revenueCents" title={t.revenueTitle} format={money} axis={moneyShort} />
        <ColumnCard period={period} name="purified" title={t.helpedTitle} format={number} axis={short} />
        <ColumnCard period={period} name="talks" title={t.talksTitle} format={number} axis={short} />
        <ColumnCard period={period} name="trades" title={t.tradesTitle} format={number} axis={short} />
      </div>

      <div className="grid columns-2">
        <div className="top-species">
          <TopSpecies list={data.topSpecies} />
        </div>
        <div className="stack side-by-side">
          <RarityCard rarity={data.rarity} />
          <Totals totals={data.totals} />
        </div>
      </div>
    </div>
  );
}

function Tile({ label, figure, format }: { label: string; figure: Figure; format: (value: number) => string }) {
  const { change, before } = figure;
  const rounded = Math.round((change ?? 0) * 100);
  return (
    <section className="card tile">
      <h2>{label}</h2>
      <div className="tile-row">
        <p className="tile-value">{format(figure.value)}</p>
        <Sparkline values={figure.values} />
      </div>
      <p className="tile-change">
        {before === undefined && t.noBefore}
        {before !== undefined && rounded === 0 && t.same(format(before))}
        {before !== undefined && rounded !== 0 && (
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

function Together({ share }: { share: number | null }) {
  return (
    <section className="card together">
      <h2>{t.together}</h2>
      {share === null ? (
        <p className="too-few">{t.tooFew}</p>
      ) : (
        <>
          <p className="together-value">{percent(share)}</p>
          <Houses lit={Math.round(share * 10)} />
        </>
      )}
      <p className="muted">{t.togetherText}</p>
    </section>
  );
}

/** Ten houses in the evening: in the lit ones, big and small were out together. */
const Houses = ({ lit }: { lit: number }) => (
  <div className="houses" role="img" aria-label={t.togetherPicture(lit)}>
    {Array.from({ length: 10 }, (_, i) => (
      <svg key={i} viewBox="0 0 32 32" data-lit={i < lit} aria-hidden="true">
        <path
          className="house"
          d="M16 3.5 2.8 14.6a1 1 0 0 0 .6 1.8H6v11a1.6 1.6 0 0 0 1.6 1.6h16.8a1.6 1.6 0 0 0 1.6-1.6v-11h2.6a1 1 0 0 0 .6-1.8z"
        />
        <path className="window" d="M11 17h4v4h-4zM17 17h4v4h-4zM11 22.6h4v3.4h-4zM17 22.6h4v3.4h-4z" />
      </svg>
    ))}
  </div>
);

function ColumnCard({
  period,
  name,
  title: heading,
  format,
  axis,
}: {
  period: Period;
  name: DayNumber;
  title: string;
  format: (value: number) => string;
  axis: (value: number) => string;
}) {
  const { places, values, weekly } = columnsOf(period.days, name, t.weekOf);
  const average = figureOf(period, name, 'average').value;
  return (
    <DayChartCard
      title={heading}
      label={heading}
      kind="columns"
      height={168}
      firstColumn={weekly ? t.week : t.day}
      figure={
        <>
          {format(average)} <small>{t.each}</small>
        </>
      }
      places={places}
      series={[{ label: '', color: 'var(--chart-1)', values }]}
      format={format}
      formatAxis={axis}
    />
  );
}

function TopSpecies({ list }: { list: AdminMetrics['topSpecies'] }) {
  return (
    <Card title={t.topTitle} text={t.topText}>
      {list.length ? (
        <RankedBars
          bars={list.slice(0, 10).map((s) => ({
            key: s.speciesId,
            label: speciesName(s.speciesId),
            href: hrefOf('content', ['creatures', s.speciesId]),
            value: s.count,
            text: number(s.count),
          }))}
        />
      ) : (
        <p className="muted">{t.topEmpty}</p>
      )}
    </Card>
  );
}

const RarityCard = ({ rarity }: { rarity: Record<Rarity, number> }) => (
  <ChartCard title={t.rarityTitle} text={t.rarityText}>
    <PartsBar
      label={t.rarityTitle}
      parts={RARITIES.map((r) => ({ label: title(r), value: rarity[r], color: RARITY_COLORS[r] }))}
      digits={1}
      format={(value, share) => `${number(value)} · ${share}`}
    />
  </ChartCard>
);

const Totals = ({ totals }: { totals: AdminMetrics['totals'] }) => {
  const list: Array<[string, string]> = [
    [t.totalFamilies, number(totals.families)],
    [t.totalPlayers, number(totals.players)],
    [t.totalKilometres, kilometres(totals.kilometres)],
    [t.totalHelped, number(totals.purified)],
    [t.totalRevenue, moneyShort(totals.revenueCents)],
  ];
  return (
    <section className="card totals">
      <h2>{t.totals}</h2>
      <dl>
        {list.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
