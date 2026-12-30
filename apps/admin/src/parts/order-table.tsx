/** Orders of the family store with their refund button. Shared by the orders page and the player page. */

import { rawContent } from '@game/content';
import type { OrderInfo } from '@game/core';
import { useState } from 'react';
import { useClient, useMay } from '../api/context.tsx';
import { dateTime, price } from '../lib/format.ts';
import { describeGrants } from '../lib/grants.ts';
import { ORDER_NAMES, offerName, STORE_NAMES } from '../lib/names.ts';
import type { BadgeTone } from '../ui/badge.tsx';
import { Badge } from '../ui/badge.tsx';
import { Button } from '../ui/button.tsx';
import { Id } from '../ui/copy.tsx';
import { ConfirmDialog } from '../ui/dialog.tsx';
import type { Column } from '../ui/table.tsx';
import { Table } from '../ui/table.tsx';
import { t as shared } from '../ui/texts.ts';
import { useToast } from '../ui/toast.tsx';
import { PlayerIdLink } from './player-link.tsx';
import { t } from './texts.ts';

const TONES: Record<OrderInfo['status'], BadgeTone> = {
  created: 'plain',
  paid: 'info',
  granted: 'good',
  refunded: 'warn',
  failed: 'bad',
  expired: 'plain',
};
const canRefund = (o: OrderInfo): boolean => o.status === 'granted' || o.status === 'paid';

export function OrderTable({
  orders,
  withPlayer,
  onChanged,
}: {
  orders: readonly OrderInfo[];
  /** Links to the player; not needed on the page of the player. */
  withPlayer?: boolean;
  onChanged: (order: OrderInfo) => void;
}) {
  const may = useMay();
  const [refund, setRefund] = useState<OrderInfo | null>(null);
  const columns: Array<Column<OrderInfo>> = [
    { key: 'when', title: t.when, time: true, cell: (o) => dateTime(o.createdAt) },
    { key: 'offer', title: t.offer, cell: (o) => <span className="strong">{offerName(o.offerId)}</span> },
    ...(withPlayer
      ? [{ key: 'player', title: t.player, cell: (o: OrderInfo) => <PlayerIdLink id={o.forPlayerId} /> }]
      : []),
    { key: 'price', title: t.price, number: true, cell: (o) => price(o.price) },
    { key: 'store', title: t.store, minor: true, cell: (o) => STORE_NAMES[o.provider] },
    {
      key: 'status',
      title: t.status,
      tight: true,
      cell: (o) => <Badge tone={TONES[o.status]}>{ORDER_NAMES[o.status]}</Badge>,
    },
    { key: 'id', title: t.order, minor: true, cell: (o) => <Id value={o.id} /> },
    ...(may('POST /admin/api/orders/:id/refund')
      ? [
          {
            key: 'refund',
            title: <span className="visually-hidden">{t.refund}</span>,
            tight: true,
            cell: (o: OrderInfo) =>
              canRefund(o) && (
                <Button kind="quiet" small icon="undo" onClick={() => setRefund(o)}>
                  {t.refund}
                </Button>
              ),
          },
        ]
      : []),
  ];
  return (
    <>
      <Table
        caption={t.ordersCaption}
        columns={columns}
        rows={orders}
        rowKey={(o) => o.id}
        off={(o) => o.status === 'expired' || o.status === 'failed'}
      />
      {refund && <RefundDialog order={refund} onClose={() => setRefund(null)} onDone={onChanged} />}
    </>
  );
}

/** What happens to the things that were bought. */
function whatHappens(order: OrderInfo): string {
  if (order.status === 'paid') return t.refundEffects.notDelivered;
  if (!order.forPlayerId) return t.refundEffects.playerGone;
  const grants = rawContent.offers.find((o) => o.id === order.offerId)?.grants ?? [];
  return t.refundEffects.takeBack(describeGrants(grants) || offerName(order.offerId));
}

function RefundDialog({
  order,
  onClose,
  onDone,
}: {
  order: OrderInfo;
  onClose: () => void;
  onDone: (order: OrderInfo) => void;
}) {
  const client = useClient();
  const toast = useToast();
  const name = offerName(order.offerId);
  return (
    <ConfirmDialog
      title={t.refundTitle(name)}
      kind="danger"
      confirm={t.refundConfirm(price(order.price))}
      effects={[
        { icon: 'undo', text: whatHappens(order) },
        { icon: 'receipt', text: t.refundEffects.mark },
        { icon: 'info', text: t.refundEffects.money[order.provider], tone: 'bad' },
      ]}
      reason={{ label: t.refundReason, hint: shared.familyReads, placeholder: t.refundPlaceholder }}
      onConfirm={async (reason) => {
        onDone(await client.call('POST /admin/api/orders/:id/refund', { params: { id: order.id }, body: { reason } }));
        toast.good(t.refunded(name));
      }}
      onClose={onClose}
    />
  );
}
