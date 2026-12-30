/** Everything that lies on a table of this player, and what can be done there. */
import type { TradeInfo } from '@game/core';
import { useEffect } from 'react';
import { useInFront } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame, useSession } from '../../state/index.ts';
import type { Loaded } from '../../state/loaded.ts';
import { createLoaded } from '../../state/loaded.ts';
import { useLoaded } from '../../state/use-loaded.ts';
import { laid, myTurn } from './trades.ts';

const tables = createLoaded<readonly TradeInfo[]>([], () => services.net.call('GET /v1/trades'));
const look = (): Promise<void> => tables.load(useSession.getState().playerId);
const lay = (trade: TradeInfo): void =>
  tables.shelf.setState((shelf) => ({ ...shelf, seen: { ...shelf.seen, value: laid(shelf.seen.value, trade) } }));
const tableNow = (id: string): TradeInfo | undefined =>
  tables.shelf.getState().seen.value.find((trade) => trade.id === id);

/** Two people look at one table on two phones. The open line calls when something moves, and this is for the times when it is closed. */
const EVERY_MS = 5_000;

/** atTable = one of them is open: then it is looked at again and again. */
export function useTrades(atTable: boolean): Loaded<readonly TradeInfo[]> & { again(): void } {
  const inFront = useInFront();
  useEffect(() => {
    if (!atTable || !inFront) return;
    const timer = setInterval(look, EVERY_MS);
    return () => clearInterval(timer);
  }, [atTable, inFront]);
  return useLoaded(tables, 'trade');
}

/** A no, or no answer at all: only a look can tell how the table stands now. A second try could do the same thing twice. */
async function ask<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await useGame.getState().onServer(call);
  } catch (error) {
    await look();
    throw error;
  }
}
/** The answer shows the table as it is now. It counts more than a list that somebody asked for before. */
async function move(call: () => Promise<TradeInfo>): Promise<TradeInfo> {
  const trade = await ask(call);
  lay(trade);
  void look();
  return trade;
}

export const trading = {
  begin: (to: string, giveUid: string): Promise<TradeInfo> =>
    move(() => services.net.call('POST /v1/trades', { body: { to, giveUid } })),
  answer: (id: string, giveUid: string): Promise<TradeInfo> =>
    move(() => services.net.call('POST /v1/trades/:id/answer', { params: { id }, body: { giveUid } })),
  /**
   * getUid = whoever was seen on the other side in this moment. The server says no when somebody else lies there by now. When this nod is not
   * asked for any more, the table shows by itself what has become of it: the other one has left, or only the answer to the nod was lost.
   */
  async nod(id: string, getUid: string): Promise<TradeInfo> {
    try {
      return await move(() => services.net.call('POST /v1/trades/:id/confirm', { params: { id }, body: { getUid } }));
    } catch (error) {
      const now = tableNow(id);
      if (now && myTurn(now, useSession.getState().playerId ?? '') !== 'nod') return now;
      throw error;
    }
  },
  async leave(trade: TradeInfo): Promise<void> {
    try {
      await ask(() => services.net.call('DELETE /v1/trades/:id', { params: { id: trade.id } }));
    } catch (error) {
      if (tableNow(trade.id)?.status === 'cancelled') return;
      throw error;
    }
    lay({ ...trade, status: 'cancelled' });
    void look();
  },
};
