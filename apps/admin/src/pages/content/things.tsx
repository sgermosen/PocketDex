/** Tables of everything that is not a creature or a globe. */
import type { CosmeticDef, ItemDef, ItemEffect, OfferDef, QuestDef, RawContent } from '@game/core';
import { BALANCE } from '@game/core';
import { hrefOf } from '../../hooks/use-route.ts';
import { decimal, distance, price } from '../../lib/format.ts';
import { describeGrants } from '../../lib/grants.ts';
import { ITEM_KINDS, title } from '../../lib/names.ts';
import { describeObjective } from '../../lib/objectives.ts';
import { describeLimits } from '../../lib/offers.ts';
import { OfferContents } from '../../parts/offer-contents.tsx';
import { RarityName } from '../../parts/rarity.tsx';
import { Card } from '../../ui/card.tsx';
import type { Column } from '../../ui/table.tsx';
import { Table } from '../../ui/table.tsx';
import type { BrowserProps } from './content.tsx';
import { Swatch } from './creature.tsx';
import { effectTexts, t } from './texts.ts';

const NameAndText = ({ name, text }: { name: string; text: string }) => (
  <span className="two-lines">
    <span className="strong">{name}</span>
    <br />
    <span>{text}</span>
  </span>
);
const nothing = <span className="muted">–</span>;

const STATS: Record<Extract<ItemEffect, { type: 'boost' }>['stat'], string> = {
  light: 'Light',
  thread: 'Thread',
  hearts: 'Friendship',
  xp: 'Experience',
};

export function describeEffect(effect: ItemEffect, raw: RawContent): string {
  switch (effect.type) {
    case 'treat':
      return effectTexts.treat(BALANCE.purify.treatPower, BALANCE.purify.favouriteTreatPower);
    case 'light':
      return effectTexts.light(effect.amount);
    case 'chime':
      return effectTexts.chime(distance(effect.everyMeters), effect.minutes, effect.element ?? '');
    case 'seed':
      return effectTexts.seed(
        raw.seedPools.find((p) => p.id === effect.pool)?.name ?? effect.pool,
        distance(effect.meters),
      );
    case 'boost':
      return effectTexts.boost(STATS[effect.stat], decimal(effect.multiplier), effect.minutes);
    case 'finder':
      return effectTexts.finder(distance(effect.radiusM), effect.minutes);
    case 'glowup':
    case 'ride':
    case 'gate':
    case 'memory':
      return effectTexts[effect.type];
  }
}

export function ItemTable({ raw }: BrowserProps) {
  const columns: Array<Column<ItemDef>> = [
    { key: 'item', title: t.item, width: '34%', cell: (i) => <NameAndText name={i.name} text={i.description} /> },
    { key: 'kind', title: t.kind, width: '11%', cell: (i) => ITEM_KINDS[i.kind] },
    { key: 'effect', title: t.effect, cell: (i) => describeEffect(i.effect, raw) },
    { key: 'rarity', title: t.rarity, width: '12%', cell: (i) => <RarityName rarity={i.rarity} /> },
    { key: 'cap', title: t.perDay, width: '8%', number: true, cell: (i) => i.dailyCap ?? nothing },
  ];
  return (
    <Card flush>
      <Table caption={t.tabs.items} columns={columns} rows={raw.items} rowKey={(i) => i.id} />
    </Card>
  );
}

export function LookTable({ raw }: BrowserProps) {
  const columns: Array<Column<CosmeticDef>> = [
    { key: 'look', title: t.look, width: '34%', cell: (c) => <NameAndText name={c.name} text={c.description} /> },
    { key: 'slot', title: t.slot, width: '11%', cell: (c) => title(c.slot) },
    {
      key: 'source',
      title: t.source,
      cell: (c) => (c.unlockLevel ? `${t.sources[c.source]} ${c.unlockLevel}` : t.sources[c.source]),
    },
    { key: 'rarity', title: t.rarity, width: '12%', cell: (c) => <RarityName rarity={c.rarity} /> },
    {
      key: 'colours',
      title: t.colours,
      width: '24%',
      minor: true,
      cell: (c) =>
        c.style.colors?.length ? (
          <span className="row row-wrap" style={{ gap: '4px 12px' }}>
            {c.style.colors.map((color) => (
              <Swatch key={color} color={color} />
            ))}
          </span>
        ) : (
          nothing
        ),
    },
  ];
  return (
    <Card flush>
      <Table caption={t.tabs.looks} columns={columns} rows={raw.cosmetics} rowKey={(c) => c.id} />
    </Card>
  );
}

export function OfferTable({ raw }: BrowserProps) {
  const columns: Array<Column<OfferDef>> = [
    { key: 'offer', title: t.offer, width: '32%', cell: (o) => <NameAndText name={o.name} text={o.description} /> },
    { key: 'section', title: t.section, width: '12%', cell: (o) => t.sections[o.section] },
    { key: 'contents', title: t.contents, cell: (o) => <OfferContents offer={o} /> },
    { key: 'price', title: t.price, width: '12%', number: true, cell: (o) => price(o.price) },
    { key: 'limits', title: t.limits, width: '16%', cell: (o) => describeLimits(o) || nothing },
  ];
  return (
    <>
      <p className="muted">
        {t.offersNote} <a href={hrefOf('live', ['shop'])}>{t.offersLink}</a>.
      </p>
      <Card flush>
        <Table caption={t.tabs.offers} columns={columns} rows={raw.offers} rowKey={(o) => o.id} />
      </Card>
    </>
  );
}

export function QuestTable({ raw }: BrowserProps) {
  const columns: Array<Column<QuestDef>> = [
    { key: 'quest', title: t.quest, width: '36%', cell: (q) => <NameAndText name={q.title} text={q.text} /> },
    { key: 'tier', title: t.tier, width: '14%', cell: (q) => t.tiers[q.tier] },
    { key: 'goal', title: t.goal, cell: (q) => describeObjective(q.objective) },
    { key: 'rewards', title: t.rewards, width: '22%', cell: (q) => describeGrants(q.rewards) },
  ];
  return (
    <>
      <p className="muted">
        {t.questsNote} <a href={hrefOf('live', ['festivals'])}>{t.questsLink}</a>.
      </p>
      <Card flush>
        <Table caption={t.tabs.quests} columns={columns} rows={raw.quests} rowKey={(q) => q.id} />
      </Card>
    </>
  );
}
