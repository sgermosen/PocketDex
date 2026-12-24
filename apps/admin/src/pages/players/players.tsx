import type { AdminPlayerRow } from '@game/core';
import { useEffect, useState } from 'react';
import { useClient } from '../../api/context.tsx';
import { hrefOf, setQuery, usePlace } from '../../hooks/use-route.ts';
import { date, dayOf } from '../../lib/format.ts';
import { Badge } from '../../ui/badge.tsx';
import { Button } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { TextField } from '../../ui/field.tsx';
import { PageHead } from '../../ui/page.tsx';
import { RiskMark } from '../../ui/risk-mark.tsx';
import { Empty, LoadView } from '../../ui/states.tsx';
import type { Column } from '../../ui/table.tsx';
import { Pager, RowLink, Table, usePaged } from '../../ui/table.tsx';
import { PlayerPage } from './player.tsx';
import { t } from './texts.ts';

export default function PlayersPage() {
  const { parts } = usePlace();
  return parts[0] ? <PlayerPage key={parts[0]} id={parts[0]} /> : <PlayerList />;
}

const WAIT_MS = 300;

/** What is typed, and the same a moment later, so that not every letter asks the server. */
function useSearch(): [text: string, setText: (text: string) => void, search: string] {
  const search = usePlace().query.q ?? '';
  const [text, setText] = useState(search);
  useEffect(() => {
    const timer = setTimeout(() => setQuery({ q: text.trim() || undefined }), WAIT_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return [text, setText, search];
}

export const PLAYER_COLUMNS: ReadonlyArray<Column<AdminPlayerRow>> = [
  {
    key: 'name',
    title: t.nickname,
    cell: (p) => <RowLink href={hrefOf('players', [p.playerId])}>{p.nickname}</RowLink>,
  },
  { key: 'role', title: t.role, cell: (p) => t.roles[p.role] },
  { key: 'level', title: t.level, number: true, cell: (p) => p.level },
  { key: 'since', title: t.since, cell: (p) => date(p.createdAt) },
  { key: 'last', title: t.lastDay, cell: (p) => (p.lastDay ? dayOf(p.lastDay) : '–') },
  { key: 'risk', title: t.risk, cell: (p) => <RiskMark risk={p.risk} /> },
  {
    key: 'status',
    title: t.status,
    tight: true,
    cell: (p) => (p.suspended ? <Badge tone="bad">{t.suspended}</Badge> : <span className="muted">{t.active}</span>),
  },
];

function PlayerList() {
  const client = useClient();
  const [text, setText, search] = useSearch();
  const paged = usePaged(`players|${search}`, (cursor, signal) =>
    client.call('GET /admin/api/players', {
      query: { ...(search ? { query: search } : {}), ...(cursor ? { cursor } : {}) },
      signal,
    }),
  );
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <div className="search-bar">
        <TextField
          label={t.search}
          hint={t.searchHint}
          icon="search"
          type="search"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={setText}
          autoFocus
        />
      </div>
      <Card flush>
        <LoadView load={paged}>
          {({ rows }) =>
            rows.length ? (
              <Table
                caption={t.caption}
                columns={PLAYER_COLUMNS}
                rows={rows}
                rowKey={(p) => p.playerId}
                href={(p) => hrefOf('players', [p.playerId])}
              />
            ) : (
              <Empty
                icon="search"
                title={search ? t.empty : t.noPlayers}
                action={search ? <Button onClick={() => setText('')}>{t.clear}</Button> : undefined}
              >
                {search ? t.emptyText : t.noPlayersText}
              </Empty>
            )
          }
        </LoadView>
        <Pager paged={paged} />
      </Card>
    </>
  );
}
