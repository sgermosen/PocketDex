/** Everything about money that lives somewhere else: the switch and the limit on our server, the orders there, the prices in the store of the phone. */
import type { OrderInfo, SafetySettings } from '@game/core';
import { useCallback, useEffect, useRef } from 'react';
import type { StorePrice } from '../../contracts/services.ts';
import { services } from '../../services/index.ts';
import { payments, useDevice, useGame, useSession } from '../../state/index.ts';
import { createLoaded } from '../../state/loaded.ts';
import { useLoaded } from '../../state/use-loaded.ts';
import { forMoney, withNews } from './store.ts';

export interface Books {
  purchases: SafetySettings['purchases'];
  capCents: number;
  orders: readonly OrderInfo[];
}
/** Which player asks does not matter: money belongs to the family. */
const ownSafety = () => ({ params: { id: useSession.getState().playerId ?? '' } });

const books = createLoaded<Books | null>(null, async () => {
  // first of all: an order that nobody wants any more may still be on its way back
  const onItsWay = await payments.onItsWay();
  const [rules, orders] = await Promise.all([
    services.net.call('GET /v1/family/players/:id/safety', ownSafety()),
    services.net.call('GET /v1/shop/orders'),
  ]);
  return { purchases: rules.purchases, capCents: rules.monthlyCapCents, orders: withNews(orders, onItsWay) };
});
/** As they are at this moment. A page that somebody left open over night remembers the ones from yesterday. */
export const booksNow = (): Books | null => books.shelf.getState().seen.value;
/** Why the newest look did not get an answer. Whoever cannot see what the others have bought must not pay. */
export const problemNow = (): unknown => books.shelf.getState().seen.error;
const prices = createLoaded<Readonly<Record<string, StorePrice>>>({}, () =>
  payments.prices(forMoney(useGame.getState().content.offers).map(({ id }) => id)),
);

export interface Till {
  /** null = nobody knows yet, or the server has not answered: see `problem`. */
  books: Books | null;
  problem: unknown;
  /** Loads again after a problem. */
  again(): void;
  /** Loads again without a word, because something has just happened. */
  look(): Promise<void>;
}

export function useTill(): Till {
  const { value, state, error, again } = useLoaded(books, 'safety');
  const look = useCallback(() => books.load(useSession.getState().playerId), []);
  useEffect(() => {
    // what counts from tomorrow, and whether the letter was opened, stands with the session
    void useSession
      .getState()
      .refresh()
      .catch(() => undefined);
    // somebody has agreed at last, or a receipt has arrived: the list says so by itself
    return services.store.onUnfinished(() => {
      void payments
        .settle()
        .then(look)
        .catch(() => undefined);
    });
  }, [look]);
  return { books: value, problem: state === 'problem' ? error : null, again, look };
}

/** What the store of this phone charges. A change of the live switches brings a new list. */
export function usePrices(): { prices: Readonly<Record<string, StorePrice>>; state: string; again(): void } {
  const { value, state, again } = useLoaded(prices, 'live');
  const language = useDevice((d) => d.locale);
  // the pretend store writes its prices in the language of the game
  const written = useRef(language);
  useEffect(() => {
    if (written.current === language) return;
    written.current = language;
    again();
  }, [again, language]);
  return { prices: value, state, again };
}

/** Rejects with a NetError. The answer of the server is in the books afterwards. */
export async function changeRules(
  patch: Partial<Pick<SafetySettings, 'purchases' | 'monthlyCapCents'>>,
): Promise<void> {
  await services.net.call('PUT /v1/family/players/:id/safety', { ...ownSafety(), body: patch });
  await Promise.all([
    books.load(useSession.getState().playerId),
    useSession
      .getState()
      .refresh()
      .catch(() => undefined),
  ]);
}
