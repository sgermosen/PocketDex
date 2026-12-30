/**
 * A pretend shop for development and tests. Instead of the payment sheet of Apple or Google it asks a question, and the
 * server of a developer takes the answer as receipt. No production server accepts it.
 */
import { content } from '@game/content';
import type { CreateOrderResponse } from '@game/core';
import { storeProductId } from '@game/core';
import type { LocalStorage, PaidReceipt, StorePrice, StoreService, Unsubscribe } from '../../contracts/services.ts';
import { texts } from '../language.ts';
import { createListeners } from '../shared/listeners.ts';

type Outcome = Awaited<ReturnType<StoreService['buy']>>;
/** decline = the server gets a receipt that it has to refuse. later = a parent or a bank still has to agree. */
export type Decision = 'approve' | 'decline' | 'cancel' | 'later';

export interface SandboxQuestion {
  order: CreateOrderResponse;
  name: string;
  price: string;
}
export interface SandboxTill {
  question(): SandboxQuestion | null;
  decide(decision: Decision): void;
  /** Answers all following questions by itself. null = ask again. */
  always(decision: Decision | null): void;
  /** The parent agrees now to everything that was left for later. */
  agreeLater(): Promise<void>;
  onChange(listener: () => void): Unsubscribe;
}

const KEY = 'sandbox.payments';
/** One of our dollars is one euro here. */
const CURRENCY = 'EUR';
interface Payment {
  orderId: string;
  state: 'waiting' | 'paid';
}

const changes = createListeners<[]>();
const arrivals = createListeners<[]>();
let open: (SandboxQuestion & { settle(decision: Decision): void }) | null = null;
let automatic: Decision | null = null;
let storage: LocalStorage | null = null;

const payments = async (): Promise<Payment[]> => (await storage?.get<Payment[]>(KEY)) ?? [];
async function remember(orderId: string, state: Payment['state'] | null): Promise<void> {
  const others = (await payments()).filter((p) => p.orderId !== orderId);
  await storage?.set(KEY, state ? [...others, { orderId, state }] : others);
}

export const sandboxTill: SandboxTill = {
  question: () => open,
  decide(decision) {
    const answered = open;
    open = null;
    changes.emit();
    answered?.settle(decision);
  },
  always(decision) {
    automatic = decision;
    if (decision && open) sandboxTill.decide(decision);
  },
  async agreeLater() {
    for (const p of await payments()) if (p.state === 'waiting') await remember(p.orderId, 'paid');
    arrivals.emit();
  },
  onChange: (listener) => changes.add(listener),
};

const receipt = (orderId: string, decision: 'approve' | 'decline'): PaidReceipt => ({
  receipt: { provider: 'sandbox', decision },
  finish: () => remember(orderId, null),
});

export function createSandboxStore(local: LocalStorage): StoreService {
  storage = local;
  const priceOf = (offerId: string): StorePrice | null => {
    const price = content.offers.find((o) => o.id === offerId)?.price;
    if (price?.currency !== 'real') return null;
    return { text: texts().price(price.cents, CURRENCY), amount: price.cents / 100, currency: CURRENCY };
  };

  function ask(order: CreateOrderResponse): Promise<Decision> {
    if (automatic) return Promise.resolve(automatic);
    open?.settle('cancel');
    const offer = content.offers.find((o) => storeProductId(o.id) === order.productId);
    return new Promise((settle) => {
      open = { order, name: offer?.name ?? order.productId, price: (offer && priceOf(offer.id)?.text) ?? '?', settle };
      changes.emit();
    });
  }

  return {
    provider: 'sandbox',
    prices: async (offers) =>
      Object.fromEntries(
        offers.map((id) => [id, priceOf(id)]).filter((entry): entry is [string, StorePrice] => entry[1] !== null),
      ),
    async buy(order): Promise<Outcome> {
      switch (await ask(order)) {
        case 'approve':
          // written down before the app goes on, like a real store does
          await remember(order.orderId, 'paid');
          return { status: 'paid', paid: receipt(order.orderId, 'approve') };
        case 'decline':
          return { status: 'paid', paid: receipt(order.orderId, 'decline') };
        case 'later':
          await remember(order.orderId, 'waiting');
          return { status: 'pending' };
        default:
          return { status: 'cancelled' };
      }
    },
    unfinished: async () =>
      (await payments())
        .filter((p) => p.state === 'paid')
        .map(({ orderId }) => ({ orderId, ...receipt(orderId, 'approve') })),
    onUnfinished: (listener) => arrivals.add(listener),
  };
}
