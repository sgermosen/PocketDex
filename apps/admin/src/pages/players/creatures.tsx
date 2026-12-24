/** All creatures that live with one player. */

import { content } from '@game/content';
import type { Creature, PlayerState } from '@game/core';
import { heartsOf } from '@game/core';
import { useMemo, useState } from 'react';
import { date, number } from '../../lib/format.ts';
import { globeName, homeOf, speciesName } from '../../lib/names.ts';
import { RarityName } from '../../parts/rarity.tsx';
import { SpeciesDot } from '../../parts/species-dot.tsx';
import { Badge } from '../../ui/badge.tsx';
import { Card } from '../../ui/card.tsx';
import { SelectField, TextField } from '../../ui/field.tsx';
import { Icon } from '../../ui/icon.tsx';
import { Empty } from '../../ui/states.tsx';
import type { Column } from '../../ui/table.tsx';
import { Pager, Table, useLocalPages } from '../../ui/table.tsx';
import { t } from './texts.ts';

type SortName = keyof typeof t.sorts;
const SORTS: Record<SortName, (a: Creature, b: Creature) => number> = {
  newest: (a, b) => b.metAt - a.metAt,
  level: (a, b) => b.level - a.level || b.love - a.love,
  hearts: (a, b) => b.love - a.love,
  name: (a, b) => speciesName(a.speciesId).localeCompare(speciesName(b.speciesId)),
};
const MOST_HEARTS = 5;

const Hearts = ({ love }: { love: number }) => {
  const have = heartsOf(love);
  return (
    <span className="hearts" role="img" aria-label={`${have} of ${MOST_HEARTS}`}>
      {Array.from({ length: MOST_HEARTS }, (_, i) => (
        <span key={i} data-on={i < have}>
          <Icon name="heart" size={14} weight={2} />
        </span>
      ))}
    </span>
  );
};

function columnsFor(state: PlayerState): ReadonlyArray<Column<Creature>> {
  return [
    {
      key: 'creature',
      title: t.creature,
      cell: (c) => {
        const species = content.speciesById.get(c.speciesId);
        return (
          <span className="row" style={{ gap: 11 }}>
            <SpeciesDot id={c.speciesId} size={24} />
            <span className="two-lines">
              <span className="strong">{speciesName(c.speciesId)}</span>
              <br />
              <span>{species ? homeOf(species) : c.speciesId}</span>
            </span>
          </span>
        );
      },
    },
    {
      key: 'rarity',
      title: t.rarity,
      cell: (c) => {
        const species = content.speciesById.get(c.speciesId);
        return species ? <RarityName rarity={species.rarity} /> : '–';
      },
    },
    { key: 'level', title: t.level, number: true, cell: (c) => c.level },
    { key: 'hearts', title: t.hearts, cell: (c) => <Hearts love={c.love} /> },
    {
      key: 'met',
      title: t.met,
      cell: (c) => (
        <span className="two-lines">
          {date(c.metAt)}
          <br />
          <span>
            {t.origins[c.origin]}, {globeName(c.metRealm)}
          </span>
        </span>
      ),
    },
    {
      key: 'notes',
      title: t.notes,
      cell: (c) => (
        <span className="row row-wrap" style={{ gap: 6 }}>
          {state.buddy === c.uid && <Badge tone="info">{t.buddy}</Badge>}
          {c.prismatic && <Badge tone="warn">{t.sparkling}</Badge>}
          {c.bound && <Badge>{t.bound}</Badge>}
          {c.nickname && (
            <span title={t.petNameWhy}>
              <Badge tone="outline">{t.hasPetName}</Badge>
            </span>
          )}
        </span>
      ),
    },
  ];
}

export function CreatureList({ state }: { state: PlayerState }) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortName>('newest');
  const found = useMemo(() => {
    const word = search.trim().toLowerCase();
    const all = Object.values(state.creatures).filter(
      (c) => !word || `${speciesName(c.speciesId)} ${c.speciesId}`.toLowerCase().includes(word),
    );
    return all.sort(SORTS[sort]);
  }, [state.creatures, search, sort]);
  const { rows, pager } = useLocalPages(found, 20, `${search}|${sort}`);
  if (!Object.keys(state.creatures).length) {
    return (
      <Card flush>
        <Empty icon="heart" title={t.noCreatures}>
          {t.noCreaturesText}
        </Empty>
      </Card>
    );
  }
  return (
    <>
      <div className="toolbar">
        <div className="toolbar-search">
          <TextField label={t.findCreature} icon="search" type="search" value={search} onChange={setSearch} />
        </div>
        <SelectField
          label={t.sort}
          value={sort}
          onChange={setSort}
          options={(Object.keys(t.sorts) as SortName[]).map((value) => ({ value, label: t.sorts[value] }))}
        />
      </div>
      <Card flush>
        {rows.length ? (
          <Table caption={t.tabs.creatures} columns={columnsFor(state)} rows={rows} rowKey={(c) => c.uid} />
        ) : (
          <Empty icon="search" title={t.noCreatureFits}>
            {t.noCreatureFitsText}
          </Empty>
        )}
        <Pager paged={pager} note={`${number(found.length)} ${t.tabs.creatures.toLowerCase()}`} />
      </Card>
    </>
  );
}
