import type { StaffMember } from '@game/core';
import { useState } from 'react';
import { useClient, useSession } from '../../api/context.tsx';
import { useLoad } from '../../hooks/use-load.ts';
import { date } from '../../lib/format.ts';
import { ROLE_NAMES } from '../../lib/names.ts';
import { Email } from '../../parts/email.tsx';
import { Badge } from '../../ui/badge.tsx';
import { Button } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { PageHead } from '../../ui/page.tsx';
import { LoadView } from '../../ui/states.tsx';
import type { Column } from '../../ui/table.tsx';
import { Table } from '../../ui/table.tsx';
import { AddDialog } from './add-dialog.tsx';
import { EditDialog } from './edit-dialog.tsx';
import { t } from './texts.ts';

export default function StaffPage() {
  const client = useClient();
  const { email } = useSession();
  const load = useLoad('staff', (signal) => client.call('GET /admin/api/staff', { signal }));
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const edited = load.data?.find((s) => s.id === editing);
  const put = (member: StaffMember): void =>
    load.replace((all) =>
      all.some((s) => s.id === member.id) ? all.map((s) => (s.id === member.id ? member : s)) : [...all, member],
    );

  const columns: ReadonlyArray<Column<StaffMember>> = [
    {
      key: 'person',
      title: t.person,
      cell: (s) => (
        <span className="row" style={{ gap: 12 }}>
          <span className="avatar">{s.email.slice(0, 2).toUpperCase()}</span>
          <span className="strong">
            <Email address={s.email} />
          </span>
          {s.email === email && <Badge tone="info">{t.you}</Badge>}
        </span>
      ),
    },
    { key: 'role', title: t.role, cell: (s) => ROLE_NAMES[s.role] },
    { key: 'app', title: t.app, cell: (s) => (s.otp ? t.linked : <Badge tone="warn">{t.notLinked}</Badge>) },
    { key: 'since', title: t.since, cell: (s) => date(s.createdAt) },
    { key: 'status', title: t.status, cell: (s) => (s.disabled ? <Badge tone="outline">{t.off}</Badge> : t.active) },
    {
      key: 'edit',
      title: <span className="visually-hidden">{t.change}</span>,
      tight: true,
      cell: (s) => (
        <Button small aria-label={t.editLabel(s.email)} onClick={() => setEditing(s.id)}>
          {t.edit}
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHead title={t.title} text={t.text}>
        <Button kind="primary" icon="plus" onClick={() => setAdding(true)}>
          {t.add}
        </Button>
      </PageHead>
      <Card flush>
        <LoadView load={load}>
          {(rows) => (
            <Table caption={t.title} columns={columns} rows={rows} rowKey={(s) => s.id} off={(s) => s.disabled} />
          )}
        </LoadView>
      </Card>
      {adding && <AddDialog onAdded={put} onClose={() => setAdding(false)} />}
      {edited && (
        <EditDialog member={edited} own={edited.email === email} onChanged={put} onClose={() => setEditing(null)} />
      )}
    </>
  );
}
