/** What everybody together has done since the first day, also those who have left. */
import type { AdminMetrics } from '@game/core';
import { RARITIES } from '@game/core';
import { ChartCard } from '../../charts/chart-card.tsx';
import { PartsBar, RankedBars } from '../../charts/small.tsx';
import { hrefOf } from '../../hooks/use-route.ts';
import { kilometres, moneyShort, number } from '../../lib/format.ts';
import { RARITY_COLORS, speciesName, title } from '../../lib/names.ts';
import { Card } from '../../ui/card.tsx';
import { t } from './texts.ts';
import { TooFew, without } from './too-few.tsx';

export const SinceTheStart = ({ data }: { data: AdminMetrics }) => (
  <div className="grid columns-2">
    <div className="top-species">
      <TopSpecies list={data.topSpecies} missing={data.totals.daysLeftOut} />
    </div>
    <div className="stack side-by-side">
      <RarityCard rarity={data.rarity} missing={data.totals.daysLeftOut} />
      <Totals totals={data.totals} />
    </div>
  </div>
);

const TopSpecies = ({ list, missing }: { list: AdminMetrics['topSpecies']; missing: number }) => (
  <Card title={t.topTitle} text={list ? `${t.topText} ${without(missing)}` : t.topText}>
    {list === null && <TooFew />}
    {list?.length === 0 && <p className="muted">{t.topEmpty}</p>}
    {list !== null && list.length > 0 && (
      <RankedBars
        bars={list.slice(0, 10).map((s) => ({
          key: s.speciesId,
          label: speciesName(s.speciesId),
          href: hrefOf('content', ['creatures', s.speciesId]),
          value: s.count,
          text: number(s.count),
        }))}
      />
    )}
  </Card>
);

const RarityCard = ({ rarity, missing }: { rarity: AdminMetrics['rarity']; missing: number }) =>
  rarity === null ? (
    <Card title={t.rarityTitle} text={t.rarityText}>
      <TooFew />
    </Card>
  ) : (
    <ChartCard title={t.rarityTitle} text={`${t.rarityText} ${without(missing)}`}>
      <PartsBar
        label={t.rarityTitle}
        parts={RARITIES.map((r) => ({ label: title(r), value: rarity[r], color: RARITY_COLORS[r] }))}
        digits={1}
        format={(value, share) => `${number(value)} · ${share}`}
      />
    </ChartCard>
  );

const Totals = ({ totals }: { totals: AdminMetrics['totals'] }) => {
  const say = (value: number | null, format: (value: number) => string) =>
    value === null ? <span className="too-few">{t.fewThatDay}</span> : format(value);
  const list = [
    [t.totalFamilies, number(totals.families)],
    [t.totalPlayers, number(totals.players)],
    [t.totalKilometres, say(totals.kilometres, kilometres)],
    [t.totalHelped, say(totals.purified, number)],
    [t.totalRevenue, moneyShort(totals.revenueCents)],
  ] as const;
  const text = totals.kilometres === null ? '' : without(totals.daysLeftOut, t.totalsLeftOut);
  return (
    <section className="card totals">
      <div className="card-head">
        <div className="grow">
          <h2>{t.totals}</h2>
          {text && <p>{text}</p>}
        </div>
      </div>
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
