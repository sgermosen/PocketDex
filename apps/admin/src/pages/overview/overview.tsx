import type { AdminMetrics } from '@game/core';
import { dayKey } from '@game/core';
import { useClient } from '../../api/context.tsx';
import { DayChartCard } from '../../charts/chart-card.tsx';
import { useLoad } from '../../hooks/use-load.ts';
import { setQuery, usePlace } from '../../hooks/use-route.ts';
import { kilometres, money, moneyShort, number, short } from '../../lib/format.ts';
import { IconButton } from '../../ui/button.tsx';
import { Segmented } from '../../ui/field.tsx';
import { PageHead } from '../../ui/page.tsx';
import { LoadView, Skeleton } from '../../ui/states.tsx';
import { Charter } from './charter.tsx';
import { ColumnCard, one } from './column-card.tsx';
import { HealthCard } from './health.tsx';
import { dayPlaces, splitDays } from './numbers.ts';
import { OutingCards } from './outings.tsx';
import { SinceTheStart } from './since-the-start.tsx';
import { t } from './texts.ts';
import { Tiles, TodayLine } from './tiles.tsx';
import { Together } from './together.tsx';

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

/** Everything that comes from the sums of the days. */
export function Numbers({ data, length }: { data: AdminMetrics; length: number }) {
  const period = splitDays(data.days, length, dayKey({ now: Date.now(), tz: 0 }));
  return (
    <div className="grid">
      <Charter charter={data.charter} />
      <Tiles period={period} />
      <TodayLine period={period} length={length} />
      <div className="grid lead-row">
        <DayChartCard
          title={t.activeTitle}
          text={t.activeText}
          kind="lines"
          label={t.activeTitle}
          firstColumn={t.day}
          height={262}
          places={dayPlaces(period.days)}
          format={number}
          formatAxis={short}
          series={[
            { label: t.players, color: 'var(--chart-1)', values: period.days.map((day) => day.activePlayers) },
            { label: t.families, color: 'var(--chart-2)', values: period.days.map((day) => day.activeFamilies) },
          ]}
        />
        <Together share={data.playedTogetherShare} />
      </div>
      <div className="grid columns-3">
        <OutingCards period={period} />
        <ColumnCard
          period={period}
          title={t.walkedTitle}
          text={data.kilometresPerFamily === null ? '' : t.perFamily(kilometres(data.kilometresPerFamily))}
          parts={one((day) => day.kilometres)}
          format={kilometres}
        />
        <ColumnCard period={period} title={t.newTitle} parts={one((day) => day.newFamilies)} />
        <ColumnCard
          period={period}
          title={t.revenueTitle}
          parts={one((day) => day.revenueCents)}
          format={money}
          axis={moneyShort}
        />
        <ColumnCard period={period} title={t.helpedTitle} parts={one((day) => day.purified)} />
        <ColumnCard period={period} title={t.talksTitle} parts={one((day) => day.talks)} />
        <ColumnCard period={period} title={t.tradesTitle} parts={one((day) => day.trades)} />
      </div>
      <SinceTheStart data={data} />
    </div>
  );
}
