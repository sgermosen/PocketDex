import type { AuditRow, StaffMember } from '@game/core';
import { useClient } from '../../api/context.tsx';
import { useLoad } from '../../hooks/use-load.ts';
import { actionIcon, actionName, describeDetail, targetKind } from '../../lib/audit.ts';
import { clockTime, date, timeZone } from '../../lib/format.ts';
import { PlayerIdLink } from '../../parts/player-link.tsx';
import { Card } from '../../ui/card.tsx';
import { Id } from '../../ui/copy.tsx';
import { Icon } from '../../ui/icon.tsx';
import { PageHead } from '../../ui/page.tsx';
import { Empty, LoadView } from '../../ui/states.tsx';
import type { Column } from '../../ui/table.tsx';
import { Pager, Table, usePaged } from '../../ui/table.tsx';
import { t } from './texts.ts';

const columnsFor = (team: readonly StaffMember[]): ReadonlyArray<Column<AuditRow>> => [
  {
    key: 'when',
    title: t.when,
    width: '15%',
    cell: (row) => (
      <span className="nowrap">
        {date(row.at)}, <span className="nums">{clockTime(row.at)}</span>
      </span>
    ),
  },
  { key: 'who', title: t.who, width: '19%', cell: (row) => <span className="break-word">{row.actor}</span> },
  {
    key: 'what',
    title: t.what,
    width: '25%',
    cell: (row) => (
      <span className="audit-what">
        <Icon name={actionIcon(row.action)} size={17} />
        <span>{actionName(row.action)}</span>
      </span>
    ),
  },
  { key: 'about', title: t.about, width: '15%', cell: (row) => <About row={row} team={team} /> },
  {
    key: 'detail',
    title: t.detail,
    cell: (row) =>
      describeDetail(row)
        .filter((line) => line !== nameOf(row.target, team))
        .map((line) => (
          <p key={line} className="break-word">
            {line}
          </p>
        )),
  },
];

const nameOf = (staffId: string | undefined, team: readonly StaffMember[]): string | undefined =>
  team.find((s) => s.id === staffId)?.email;

function About({ row, team }: { row: AuditRow; team: readonly StaffMember[] }) {
  const target = row.target ?? '';
  switch (targetKind(row)) {
    case 'player':
      return (
        <>
          {t.player} <PlayerIdLink id={target} />
        </>
      );
    case 'order':
      return (
        <span className="nowrap">
          {t.order} <Id value={target} />
        </span>
      );
    case 'staff':
      return <span className="break-word">{nameOf(target, team) ?? target}</span>;
    case 'other':
      return <code className="break-word">{target}</code>;
    case undefined:
      return null;
  }
}

export default function AuditPage() {
  const client = useClient();
  const paged = usePaged('audit', (cursor, signal) =>
    client.call('GET /admin/api/audit', { query: cursor ? { cursor } : {}, signal }),
  );
  // Only to show names instead of ids. Without it the log is still complete.
  const team = useLoad('staff', (signal) => client.call('GET /admin/api/staff', { signal }));
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <Card flush>
        <LoadView load={paged}>
          {({ rows }) =>
            rows.length ? (
              <Table caption={t.title} columns={columnsFor(team.data ?? [])} rows={rows} rowKey={(row) => row.id} top />
            ) : (
              <Empty icon="history" title={t.empty}>
                {t.emptyText}
              </Empty>
            )
          }
        </LoadView>
        <Pager paged={paged} note={paged.data?.rows.length ? t.zone(timeZone()) : undefined} />
      </Card>
    </>
  );
}
