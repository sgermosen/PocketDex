/** Friends, ledger, devices and signals of one player. */
import type { AdminFriend, AdminPlayerDetail } from '@game/core';
import { hrefOf } from '../../hooks/use-route.ts';
import { date, dateTime, dayOf, signed } from '../../lib/format.ts';
import { currencyName, reasonName, ruleName, signalText } from '../../lib/ledger.ts';
import { Badge } from '../../ui/badge.tsx';
import { Card } from '../../ui/card.tsx';
import { Id } from '../../ui/copy.tsx';
import { Empty, Note } from '../../ui/states.tsx';
import type { Column } from '../../ui/table.tsx';
import { Pager, RowLink, Table, useLocalPages } from '../../ui/table.tsx';
import { t } from './texts.ts';

type Entry = AdminPlayerDetail['ledger'][number];
type Device = AdminPlayerDetail['devices'][number];
type Signal = AdminPlayerDetail['signals'][number];

const PlayerName = ({ playerId, nickname }: { playerId: string; nickname: string }) => (
  <RowLink href={hrefOf('players', [playerId])}>{nickname}</RowLink>
);

function Yes({ yes }: { yes: AdminFriend['yesHere'] }) {
  if (!yes) return <span className="muted">{t.yesMissing}</span>;
  return (
    <span className="two-lines">
      {yes.by ? <PlayerName {...yes.by} /> : t.yesHasLeft}
      <br />
      <span className="nums">{date(yes.at)}</span>
    </span>
  );
}

const FRIENDS: ReadonlyArray<Column<AdminFriend>> = [
  { key: 'name', title: t.nickname, cell: (f) => <PlayerName {...f} /> },
  {
    key: 'status',
    title: t.status,
    cell: (f) => <Badge tone={f.status === 'friend' ? 'good' : 'outline'}>{t.friendStatus[f.status]}</Badge>,
  },
  { key: 'since', title: t.friendsSince, time: true, cell: (f) => date(f.since) },
  { key: 'here', title: t.yesHere, cell: (f) => (f.ended ? '–' : <Yes yes={f.yesHere} />) },
  { key: 'there', title: t.yesThere, cell: (f) => (f.ended ? '–' : <Yes yes={f.yesThere} />) },
];
const UNTIL: Column<AdminFriend> = {
  key: 'until',
  title: t.friendsUntil,
  cell: ({ ended }) =>
    ended ? (
      <span className="two-lines">
        <span className="nums">{date(ended.at)}</span>
        <br />
        <span>
          {t.endedBy} {ended.by ? <PlayerName {...ended.by} /> : t.yesHasLeft}
        </span>
      </span>
    ) : (
      '–'
    ),
};
const FRIENDS_AND_ENDED = [...FRIENDS.slice(0, 3), UNTIL, ...FRIENDS.slice(3)];
/** The same two can have been friends more than once. */
const friendKey = (f: AdminFriend): string => `${f.playerId} ${f.ended?.at ?? ''}`;

export function FriendList({ player: { friends } }: { player: AdminPlayerDetail }) {
  const hasEnded = friends.some((f) => f.ended);
  return (
    <div className="stack">
      {hasEnded && <Note tone="info">{t.endedText}</Note>}
      <Card flush>
        {friends.length ? (
          <Table
            caption={t.friendsCaption}
            columns={hasEnded ? FRIENDS_AND_ENDED : FRIENDS}
            rows={friends}
            rowKey={friendKey}
          />
        ) : (
          <Empty icon="together" title={t.noFriends}>
            {t.noFriendsText}
          </Empty>
        )}
      </Card>
    </div>
  );
}

const LEDGER: ReadonlyArray<Column<Entry>> = [
  { key: 'when', title: t.when, time: true, cell: (e) => dateTime(e.at) },
  { key: 'why', title: t.why, cell: (e) => <span title={e.reason}>{reasonName(e.reason)}</span> },
  { key: 'what', title: t.what, cell: (e) => currencyName(e.currency) },
  {
    key: 'amount',
    title: t.amount,
    number: true,
    cell: (e) => <span data-sign={e.delta < 0 ? 'minus' : 'plus'}>{signed(e.delta)}</span>,
  },
];

export function LedgerList({ player }: { player: AdminPlayerDetail }) {
  const { rows, pager } = useLocalPages(player.ledger, 25);
  return (
    <Card flush>
      {rows.length ? (
        <Table
          caption={t.ledgerCaption}
          columns={LEDGER}
          rows={rows}
          rowKey={(e, i) => `${e.at}-${e.currency}-${i}`}
          small
        />
      ) : (
        <Empty icon="history" title={t.noLedger}>
          {t.noLedgerText}
        </Empty>
      )}
      <Pager paged={pager} note={rows.length ? t.ledgerNewest : undefined} />
    </Card>
  );
}

const DEVICES: ReadonlyArray<Column<Device>> = [
  { key: 'platform', title: t.platform, cell: (d) => <span className="strong">{t.platforms[d.platform]}</span> },
  {
    key: 'trust',
    title: t.trust,
    cell: (d) =>
      d.trust === 'verified' ? (
        <Badge tone="good" icon="check">
          {t.trusts.verified}
        </Badge>
      ) : (
        <Badge tone="warn">{t.trusts.basic}</Badge>
      ),
  },
  { key: 'last', title: t.lastDay, cell: (d) => dayOf(d.lastDay) },
  { key: 'id', title: t.device, cell: (d) => <Id value={d.id} /> },
];

export const DeviceList = ({ player }: { player: AdminPlayerDetail }) => (
  <Card flush>
    {player.devices.length ? (
      <Table caption={t.tabs.devices} columns={DEVICES} rows={player.devices} rowKey={(d) => d.id} />
    ) : (
      <Empty icon="phone" title={t.noDevices}>
        {t.noDevicesText}
      </Empty>
    )}
  </Card>
);

const SIGNALS: ReadonlyArray<Column<Signal>> = [
  { key: 'when', title: t.when, time: true, cell: (s) => dateTime(s.at) },
  { key: 'rule', title: t.rule, cell: (s) => <span className="strong">{ruleName(s.rule)}</span> },
  { key: 'detail', title: t.detail, cell: (s) => <span className="wrap-anywhere">{signalText(s)}</span> },
  { key: 'points', title: t.points, number: true, cell: (s) => `+${s.points}` },
];

export const SignalList = ({ player }: { player: AdminPlayerDetail }) =>
  player.signals.length ? (
    <div className="stack">
      <Note tone="info">{t.signalsText}</Note>
      <Card flush>
        <Table caption={t.tabs.signals} columns={SIGNALS} rows={player.signals} rowKey={(s, i) => `${s.at}-${i}`} />
      </Card>
    </div>
  ) : (
    <Card flush>
      <Empty icon="shield" tone="good" title={t.noSignals}>
        {t.noSignalsText}
      </Empty>
    </Card>
  );
