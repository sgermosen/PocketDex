import type { AdminPlayerDetail } from '@game/core';
import { useState } from 'react';
import { useClient, useMay } from '../../api/context.tsx';
import { useLoad } from '../../hooks/use-load.ts';
import { hrefOf, setQuery, usePlace } from '../../hooks/use-route.ts';
import { date } from '../../lib/format.ts';
import { OrderTable } from '../../parts/order-table.tsx';
import { t as words } from '../../parts/texts.ts';
import { Badge } from '../../ui/badge.tsx';
import { Button } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { PageHead } from '../../ui/page.tsx';
import { RiskMark } from '../../ui/risk-mark.tsx';
import { Empty, LoadView, Note } from '../../ui/states.tsx';
import { Tabs } from '../../ui/tabs.tsx';
import { CreatureList } from './creatures.tsx';
import { GiveDialog, PauseDialog, WorseDialog } from './dialogs.tsx';
import { DeviceList, FriendList, LedgerList, SignalList } from './lists.tsx';
import { Profile } from './profile.tsx';
import { t } from './texts.ts';

type TabName = keyof typeof t.tabs;

export function PlayerPage({ id }: { id: string }) {
  const client = useClient();
  const load = useLoad(`player-${id}`, (signal) =>
    client.call('GET /admin/api/players/:id', { params: { id }, signal }),
  );
  if (!load.data) {
    return (
      <>
        <PageHead title={t.title} back={{ href: hrefOf('players'), label: t.back }} />
        <Card flush>
          <LoadView load={load}>{() => null}</LoadView>
        </Card>
      </>
    );
  }
  return <PlayerView player={load.data} onChanged={load.reload} refreshing={load.loading} />;
}

/** For somebody who plays alone the first button does the same. */
const canChangeFamily = ({ household }: AdminPlayerDetail): boolean =>
  household.players > 1 && (household.paused || household.playing > 0);

function PlayerView({
  player,
  onChanged,
  refreshing,
}: {
  player: AdminPlayerDetail;
  onChanged: () => void;
  refreshing: boolean;
}) {
  const may = useMay();
  const { query } = usePlace();
  const [dialog, setDialog] = useState<'give' | 'pause' | 'pauseFamily' | 'worse' | null>(null);
  const tab = (query.tab && query.tab in t.tabs ? query.tab : 'profile') as TabName;
  const counts: Partial<Record<TabName, number>> = {
    creatures: Object.keys(player.state.creatures).length,
    friends: player.friends.length,
    orders: player.orders.length,
    devices: player.devices.length,
    signals: player.signals.length,
  };
  const close = (): void => setDialog(null);
  return (
    <>
      <PageHead
        title={player.nickname}
        back={{ href: hrefOf('players'), label: t.back }}
        text={
          <>
            <span className="row row-wrap player-line">
              <Badge tone="outline">{t.roles[player.role]}</Badge>
              <span>
                {t.level} {player.level}
              </span>
              <span className="row" style={{ gap: 8 }}>
                {t.risk} <RiskMark risk={player.risk} />
              </span>
              {player.suspended && <Badge tone="bad">{t.suspended}</Badge>}
            </span>
            <span className="small" style={{ display: 'block', marginTop: 8 }}>
              {t.seen}
            </span>
          </>
        }
      >
        {may('POST /admin/api/players/:id/suspend') && (
          <Button icon={player.suspended ? 'undo' : 'stop'} onClick={() => setDialog('pause')}>
            {player.suspended ? t.resume : t.pause}
          </Button>
        )}
        {may('POST /admin/api/players/:id/suspend-family') && canChangeFamily(player) && (
          <Button icon={player.household.paused ? 'undo' : 'players'} onClick={() => setDialog('pauseFamily')}>
            {player.household.paused ? t.resumeFamily : t.pauseFamily}
          </Button>
        )}
        {may('POST /admin/api/players/:id/grant') && (
          <Button kind="primary" icon="gift" onClick={() => setDialog('give')}>
            {t.give}
          </Button>
        )}
      </PageHead>
      {player.suspended && (
        <div style={{ marginBottom: 20 }}>
          <Note
            tone="bad"
            title={t.pausedNote}
            action={
              may('POST /admin/api/players/:id/suspend') && (
                <Button small onClick={() => setDialog('worse')}>
                  {t.changeReason}
                </Button>
              )
            }
          >
            {player.pause && (
              <p>
                {t.pausedSince(
                  date(player.pause.at),
                  player.pause.why ? words.pauseReasons[player.pause.why] : words.pauseUnknown,
                )}
                {player.pause.family && ` ${t.pausedTogether}`}
              </p>
            )}
            <p>{t.pausedText}</p>
          </Note>
        </div>
      )}
      <Tabs<TabName>
        label={t.tabsLabel}
        value={tab}
        onChange={(value) => setQuery({ tab: value === 'profile' ? undefined : value })}
        tabs={(Object.keys(t.tabs) as TabName[]).map((value) => ({
          value,
          label: t.tabs[value],
          ...(counts[value] === undefined ? {} : { count: counts[value] }),
        }))}
      >
        <div className={refreshing ? 'refreshing' : undefined}>
          {tab === 'profile' && <Profile player={player} />}
          {tab === 'creatures' && <CreatureList state={player.state} />}
          {tab === 'friends' && <FriendList player={player} />}
          {tab === 'ledger' && <LedgerList player={player} />}
          {tab === 'orders' && (
            <Card flush>
              {player.orders.length ? (
                <OrderTable orders={player.orders} onChanged={onChanged} />
              ) : (
                <Empty icon="receipt" title={t.noOrders}>
                  {t.noOrdersText}
                </Empty>
              )}
            </Card>
          )}
          {tab === 'devices' && <DeviceList player={player} />}
          {tab === 'signals' && <SignalList player={player} />}
        </div>
      </Tabs>
      {dialog === 'give' && <GiveDialog player={player} onClose={close} onDone={onChanged} />}
      {dialog === 'worse' && <WorseDialog player={player} onClose={close} onDone={onChanged} />}
      {(dialog === 'pause' || dialog === 'pauseFamily') && (
        <PauseDialog player={player} whole={dialog === 'pauseFamily'} onClose={close} onDone={onChanged} />
      )}
    </>
  );
}
