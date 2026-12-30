import type { AdminOrder } from '@game/core';
import { useClient } from '../../api/context.tsx';
import { setQuery, usePlace } from '../../hooks/use-route.ts';
import { ORDER_NAMES } from '../../lib/names.ts';
import { OrderTable } from '../../parts/order-table.tsx';
import { Card } from '../../ui/card.tsx';
import { Segmented } from '../../ui/field.tsx';
import { PageHead } from '../../ui/page.tsx';
import { Empty, LoadView } from '../../ui/states.tsx';
import { Pager, usePaged } from '../../ui/table.tsx';
import { t } from './texts.ts';

type Status = AdminOrder['status'];
type Filter = Status | 'all';
const FILTERS: readonly Filter[] = ['all', 'granted', 'refunded', 'paid', 'created', 'failed', 'expired'];

export default function OrdersPage() {
  const client = useClient();
  const { query } = usePlace();
  const status = FILTERS.includes(query.status as Filter) ? (query.status as Filter) : 'all';
  const paged = usePaged(`orders|${status}`, (cursor, signal) =>
    client.call('GET /admin/api/orders', {
      query: { ...(status === 'all' ? {} : { status }), ...(cursor ? { cursor } : {}) },
      signal,
    }),
  );
  const changed = (order: AdminOrder): void =>
    paged.replace((page) => ({ ...page, rows: page.rows.map((o) => (o.id === order.id ? order : o)) }));
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <div className="toolbar">
        <Segmented<Filter>
          label={t.status}
          value={status}
          options={FILTERS.map((value) => ({ value, label: value === 'all' ? t.all : ORDER_NAMES[value] }))}
          onChange={(value) => setQuery({ status: value === 'all' ? undefined : value })}
        />
      </div>
      <Card flush>
        <LoadView load={paged}>
          {({ rows }) =>
            rows.length ? (
              <OrderTable orders={rows} withPlayer onChanged={changed} />
            ) : status === 'all' ? (
              <Empty icon="receipt" title={t.emptyTitle}>
                {t.emptyText}
              </Empty>
            ) : (
              <Empty icon="receipt" title={t.noneTitle(ORDER_NAMES[status])}>
                {t.noneText}
              </Empty>
            )
          }
        </LoadView>
        <Pager paged={paged} />
      </Card>
    </>
  );
}
