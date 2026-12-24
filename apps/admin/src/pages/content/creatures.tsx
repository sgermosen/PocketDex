/** All creatures with filters. The filters are part of the address, so a list can be shared as a link. */

import type { Species } from '@game/core';
import { ELEMENTS, MOODS, RARITIES } from '@game/core';
import { useEffect, useMemo, useState } from 'react';
import { setQuery, usePlace } from '../../hooks/use-route.ts';
import { homeOf, title } from '../../lib/names.ts';
import { RarityName } from '../../parts/rarity.tsx';
import { SpeciesDot } from '../../parts/species-dot.tsx';
import { Button } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import type { Option } from '../../ui/field.tsx';
import { SelectField, TextField } from '../../ui/field.tsx';
import { Empty } from '../../ui/states.tsx';
import type { Column } from '../../ui/table.tsx';
import { Pager, RowLink, Table, useLocalPages } from '../../ui/table.tsx';
import type { BrowserProps } from './content.tsx';
import { t } from './texts.ts';

const PAGE = 25;
const FILTERS = ['q', 'home', 'element', 'mood', 'rarity'] as const;
type Filters = Partial<Record<(typeof FILTERS)[number], string>>;

/** Where "All creatures" leads to: the list as it was last seen, filters included. */
let lastList: string | undefined;
export const lastCreatureList = (): string | undefined => lastList;

const homeId = (s: Species): string => s.eventId ?? s.realm;
const wordsOf = (s: Species): string =>
  [s.name, s.id, s.no, s.moment, s.mischief, s.gift, s.askTogether, s.trick.name].join(' ').toLowerCase();

export function findCreatures(species: readonly Species[], filters: Filters): Species[] {
  const words = (filters.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return species.filter(
    (s) =>
      (!filters.home || homeId(s) === filters.home) &&
      (!filters.element || s.element === filters.element) &&
      (!filters.mood || s.mood === filters.mood) &&
      (!filters.rarity || s.rarity === filters.rarity) &&
      words.every((w) => wordsOf(s).includes(w)),
  );
}

const orAll = (values: readonly string[]): Array<Option<string>> => [
  { value: '', label: t.all },
  ...values.map((value) => ({ value, label: title(value) })),
];

export function CreatureTable({ raw, linkTo }: BrowserProps) {
  const { query } = usePlace();
  const [text, setText] = useState(query.q ?? '');
  const filters = Object.fromEntries(FILTERS.map((f) => [f, query[f]]).filter(([, v]) => v)) as Filters;
  const key = JSON.stringify(filters);
  const found = useMemo(() => findCreatures(raw.species, JSON.parse(key) as Filters), [raw, key]);
  const { rows, pager } = useLocalPages(found, PAGE, key);
  useEffect(() => {
    lastList = window.location.hash;
  });
  const homes = [...raw.realms, ...raw.events].map((h) => ({ value: h.id, label: h.name }));
  const select = (filter: 'home' | 'element' | 'mood' | 'rarity', options: Array<Option<string>>) => (
    <SelectField
      label={t[filter]}
      value={filters[filter] ?? ''}
      options={options}
      onChange={(value) => setQuery({ [filter]: value || undefined })}
    />
  );
  const columns: Array<Column<Species>> = [
    { key: 'no', title: t.number, number: true, width: '64px', cell: (s) => <span className="muted">{s.no}</span> },
    {
      key: 'name',
      title: t.creature,
      width: '19%',
      cell: (s) => (
        <span className="row" style={{ gap: 11 }}>
          <SpeciesDot id={s.id} size={22} />
          <RowLink href={linkTo(['creatures', s.id])}>{s.name}</RowLink>
        </span>
      ),
    },
    { key: 'home', title: t.home, width: '16%', cell: homeOf },
    { key: 'element', title: t.element, width: '9%', cell: (s) => title(s.element) },
    { key: 'mood', title: t.mood, width: '9%', cell: (s) => title(s.mood) },
    { key: 'rarity', title: t.rarity, width: '12%', cell: (s) => <RarityName rarity={s.rarity} /> },
    { key: 'moment', title: t.moment, minor: true, cell: (s) => <span className="quiet-text">{s.moment}</span> },
  ];
  return (
    <>
      <div className="toolbar">
        <div className="toolbar-search">
          <TextField
            label={t.search}
            icon="search"
            type="search"
            placeholder={t.searchHint}
            value={text}
            onChange={(value) => {
              setText(value);
              setQuery({ q: value.trim() || undefined });
            }}
          />
        </div>
        {select('home', [{ value: '', label: t.all }, ...homes])}
        {select('element', orAll(ELEMENTS))}
        {select('mood', orAll(MOODS))}
        {select('rarity', orAll(RARITIES))}
      </div>
      <Card flush>
        {rows.length ? (
          <Table
            caption={t.tabs.creatures}
            columns={columns}
            rows={rows}
            rowKey={(s) => s.id}
            href={(s) => linkTo(['creatures', s.id])}
          />
        ) : (
          <Empty
            icon="search"
            title={t.noneFits}
            action={
              <Button
                onClick={() => {
                  setText('');
                  setQuery(Object.fromEntries(FILTERS.map((f) => [f, undefined])));
                }}
              >
                {t.clear}
              </Button>
            }
          >
            {t.noneFitsText}
          </Empty>
        )}
        {rows.length > 0 && <Pager paged={pager} note={t.count(found.length, raw.species.length)} />}
      </Card>
    </>
  );
}
