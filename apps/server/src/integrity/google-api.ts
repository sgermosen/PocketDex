/**
 * Talks to Google APIs as a service account: signs a short statement with the account's key, exchanges it for an access
 * token and keeps that token until shortly before it ends. Used for Play Integrity and for the Play Store.
 */
import { sign } from 'node:crypto';

export interface ServiceAccount {
  clientEmail: string;
  /** PEM text of the RSA key. */
  privateKey: string;
  tokenUri: string;
}

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface GoogleApiOptions {
  account: ServiceAccount;
  scope: string;
  fetch?: Fetch;
  now?: () => number;
  timeoutMs?: number;
}

export interface GoogleApi {
  /** Answers with status and parsed body for every reply; throws only when Google cannot be reached or refuses us. */
  call(method: 'GET' | 'POST', url: string, body?: unknown): Promise<{ status: number; body: unknown }>;
}

/** Google cannot be reached, is overloaded or does not accept our service account. */
export class GoogleApiError extends Error {
  readonly status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = 'GoogleApiError';
    this.status = status;
  }
}

const GRANT = 'urn:ietf:params:oauth:grant-type:jwt-bearer';
const TOKEN_LIFE_S = 3600;
/** A token is replaced this long before it ends. */
const RENEW_EARLY_MS = 5 * 60_000;

const part = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url');

export function signJwt(claims: Record<string, unknown>, privateKey: string): string {
  const text = `${part({ alg: 'RS256', typ: 'JWT' })}.${part(claims)}`;
  return `${text}.${sign('sha256', Buffer.from(text), privateKey).toString('base64url')}`;
}

export function createGoogleApi(options: GoogleApiOptions): GoogleApi {
  const { account, scope } = options;
  const send = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  const timeoutMs = options.timeoutMs ?? 10_000;
  let token: { value: string; renewAt: number } | undefined;
  let pending: Promise<string> | undefined;

  async function request(url: string, init: RequestInit): Promise<{ status: number; body: unknown }> {
    let response: Response;
    let text: string;
    try {
      response = await send(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
      text = await response.text();
    } catch (error) {
      throw new GoogleApiError(`Cannot reach ${new URL(url).host}: ${(error as Error).message}`);
    }
    if (response.status === 429 || response.status >= 500) {
      throw new GoogleApiError(`${new URL(url).host} answered ${response.status}`, response.status);
    }
    try {
      return { status: response.status, body: text ? JSON.parse(text) : {} };
    } catch {
      throw new GoogleApiError(`${new URL(url).host} sent an answer that is not JSON`, response.status);
    }
  }

  async function newToken(): Promise<string> {
    const iat = Math.floor(now() / 1000);
    const claims = { iss: account.clientEmail, scope, aud: account.tokenUri, iat, exp: iat + TOKEN_LIFE_S };
    const { status, body } = await request(account.tokenUri, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: GRANT, assertion: signJwt(claims, account.privateKey) }).toString(),
    });
    const reply = body as { access_token?: unknown; expires_in?: unknown; error?: unknown };
    if (status !== 200 || typeof reply.access_token !== 'string') {
      throw new GoogleApiError(`Google refused the service account: ${String(reply.error ?? status)}`, status);
    }
    const lifeMs = (typeof reply.expires_in === 'number' ? reply.expires_in : TOKEN_LIFE_S) * 1000;
    token = { value: reply.access_token, renewAt: now() + Math.max(lifeMs - RENEW_EARLY_MS, lifeMs / 2) };
    return reply.access_token;
  }

  /** Many requests may ask at the same time; only one of them fetches. */
  function accessToken(): Promise<string> {
    if (token && now() < token.renewAt) return Promise.resolve(token.value);
    pending ??= newToken().finally(() => {
      pending = undefined;
    });
    return pending;
  }

  return {
    async call(method, url, body) {
      for (let attempt = 0; ; attempt++) {
        const bearer = await accessToken();
        const reply = await request(url, {
          method,
          headers: {
            authorization: `Bearer ${bearer}`,
            accept: 'application/json',
            ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
        if (reply.status !== 401 && reply.status !== 403) return reply;
        // a token can be withdrawn early: get a new one, once
        if (token?.value === bearer) token = undefined;
        if (reply.status === 403 || attempt > 0) {
          throw new GoogleApiError(`Google does not allow this call: ${reasonOf(reply.body)}`, reply.status);
        }
      }
    },
  };
}

/** The message inside a Google error body. */
export function reasonOf(body: unknown): string {
  const error = (body as { error?: { message?: unknown; status?: unknown } } | null)?.error;
  return String(error?.message ?? error?.status ?? 'no reason given');
}
