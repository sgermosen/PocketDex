/** What is on sale. Prices and contents come with the app; here offers are only shown or hidden. */

import { rawContent } from '@game/content';
import type { OfferDef } from '@game/core';
import { price } from '../../lib/format.ts';
import { describeGrants } from '../../lib/grants.ts';
import { describeLimits } from '../../lib/offers.ts';
import { offersOf, setMember } from '../../live/config.ts';
import { Badge } from '../../ui/badge.tsx';
import { Card } from '../../ui/card.tsx';
import { Switch } from '../../ui/field.tsx';
import type { Column } from '../../ui/table.tsx';
import { Table } from '../../ui/table.tsx';
import type { PartProps } from './live.tsx';
import { shopTexts as t } from './texts.ts';

type Section = keyof typeof t.sections;

/** What is inside, unless the name says it already. */
const contentsOf = (o: OfferDef): string | undefined => {
  const text = describeGrants(o.grants);
  return text === o.name ? undefined : text;
};

export function Shop({ live, edit }: PartProps) {
  const sells = live.flags.sellShortcuts ?? false;
  const paidShortcut = (o: OfferDef): boolean => !!o.shortcut && o.price.currency === 'real';
  const columns: Array<Column<OfferDef>> = [
    {
      key: 'offer',
      title: t.offer,
      cell: (o) => (
        <span className="two-lines">
          <span className="row" style={{ gap: 9 }}>
            <span className="strong">{o.name}</span>
            {o.shortcut && <Badge tone="outline">{t.shortcut}</Badge>}
          </span>
          <span>{o.description}</span>
        </span>
      ),
    },
    {
      key: 'contents',
      title: t.contents,
      minor: true,
      width: '29%',
      cell: (o) => contentsOf(o) ?? <span className="muted">{t.sameAsName}</span>,
    },
    { key: 'price', title: t.price, number: true, width: '12%', cell: (o) => price(o.price) },
    {
      key: 'limits',
      title: t.limits,
      width: '17%',
      cell: (o) => describeLimits(o) || <span className="muted">–</span>,
    },
    {
      key: 'shown',
      title: t.shown,
      width: '82px',
      cell: (o) => {
        const off = paidShortcut(o) && !sells;
        return (
          <span title={off ? t.hiddenBySwitch : undefined}>
            <Switch
              label={t.show(o.name)}
              checked={!live.hiddenOffers.includes(o.id) && !off}
              disabled={off}
              onChange={(on) => edit((old) => ({ ...old, hiddenOffers: setMember(old.hiddenOffers, o.id, !on) }))}
            />
          </span>
        );
      },
    },
  ];
  const offers = offersOf(rawContent, live);
  return (
    <>
      <Card>
        <div className="setting setting-only">
          <div className="setting-text">
            <h2>{t.shortcuts}</h2>
            <p>{t.shortcutsText}</p>
          </div>
          <Switch
            label={t.shortcuts}
            checked={sells}
            onChange={(on) => edit((old) => ({ ...old, flags: { ...old.flags, sellShortcuts: on } }))}
          />
        </div>
      </Card>
      {(Object.keys(t.sections) as Section[]).map((section) => {
        const list = offers.filter((o) => o.section === section);
        return (
          list.length > 0 && (
            <Card key={section} flush title={t.sections[section].title} text={t.sections[section].text}>
              <Table
                caption={t.sections[section].title}
                columns={columns}
                rows={list}
                rowKey={(o) => o.id}
                off={(o) => live.hiddenOffers.includes(o.id) || (paidShortcut(o) && !sells)}
              />
            </Card>
          )
        );
      })}
    </>
  );
}
