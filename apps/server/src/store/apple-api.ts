/** App Store Server API: what Apple knows now about a purchase, and which refunds there were. Needs a key. */
import { AppStoreServerAPIClient, Environment, NotificationTypeV2 } from '@apple/app-store-server-library';
import type { Fetch } from '../integrity/google-api.ts';

export type StoreEnvironment = 'production' | 'sandbox';
export const ENVIRONMENT = { production: Environment.PRODUCTION, sandbox: Environment.SANDBOX } as const;

export interface AppleApiKey {
  issuerId: string;
  keyId: string;
  /** PEM text of the .p8 file. */
  privateKey: string;
}

/** Everything that comes back is signed by Apple and still has to be checked. */
export interface AppleApi {
  /** undefined when this environment does not know the transaction. */
  transaction(id: string, environment: StoreEnvironment): Promise<string | undefined>;
  /** Messages about refunds since a moment. Apple keeps them for 180 days. */
  refunds(since: number, environment: StoreEnvironment): Promise<string[]>;
}

const TIMEOUT_MS = 10_000;
/** Transaction not found, or an id that this environment does not know. */
const UNKNOWN_TRANSACTION = [400, 404];

/** Apple's client, with a shorter patience and an exchangeable network. */
class Client extends AppStoreServerAPIClient {
  private readonly send: Fetch;

  constructor(key: AppleApiKey, bundleId: string, environment: Environment, send: Fetch) {
    super(key.privateKey, key.keyId, key.issuerId, bundleId, environment);
    this.send = send;
  }

  protected override makeFetchRequest(
    path: string,
    query: URLSearchParams,
    method: string,
    body: string | Buffer | undefined,
    headers: Record<string, string>,
  ): Promise<Response> {
    const url = `${this.urlBase}${path}${query.size ? `?${query}` : ''}`;
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    return this.send(url, { method, headers, signal, ...(typeof body === 'string' ? { body } : {}) });
  }
}

export function createAppleApi(options: {
  bundleId: string;
  key: AppleApiKey;
  fetch?: Fetch;
  now?: () => number;
}): AppleApi {
  const send = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  const clientFor = (e: StoreEnvironment) => new Client(options.key, options.bundleId, ENVIRONMENT[e], send);
  const clients = { production: clientFor('production'), sandbox: clientFor('sandbox') };
  return {
    async transaction(id, environment) {
      try {
        return (await clients[environment].getTransactionInfo(id)).signedTransactionInfo;
      } catch (error) {
        if (UNKNOWN_TRANSACTION.includes((error as { httpStatusCode?: number }).httpStatusCode ?? 0)) return undefined;
        throw error;
      }
    },

    async refunds(since, environment) {
      const question = { startDate: since, endDate: now(), notificationType: NotificationTypeV2.REFUND };
      const found: string[] = [];
      let page: string | null = null;
      do {
        const reply = await clients[environment].getNotificationHistory(page, question);
        for (const { signedPayload } of reply.notificationHistory ?? []) if (signedPayload) found.push(signedPayload);
        page = reply.hasMore ? (reply.paginationToken ?? null) : null;
      } while (page);
      return found;
    },
  };
}
