/**
 * Checks who sent a push message: Google Pub/Sub signs every delivery with a token for the service account that we chose
 * (OpenID Connect). https://cloud.google.com/pubsub/docs/authenticate-push-subscriptions
 */
import type { KeyObject } from 'node:crypto';
import { createPublicKey, verify } from 'node:crypto';
import type { Fetch } from '../integrity/google-api.ts';

export interface OidcOptions {
  /** The audience and the service account that were entered in the push subscription. */
  audience: string;
  serviceAccount: string;
  keysUrl?: string;
  fetch?: Fetch;
  now?: () => number;
}

const GOOGLE_KEYS = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS: readonly unknown[] = ['https://accounts.google.com', 'accounts.google.com'];
const SKEW_S = 60;
const KEEP_KEYS_MS = 60 * 60_000;
/** An unknown key id makes us look again, but strangers must not be able to make us ask all the time. */
const ASK_AGAIN_MS = 60_000;

interface Claims {
  iss?: unknown;
  aud?: unknown;
  exp?: unknown;
  iat?: unknown;
  email?: unknown;
  email_verified?: unknown;
}

const json = (part: string | undefined): Record<string, unknown> =>
  JSON.parse(Buffer.from(part ?? '', 'base64url').toString('utf8')) as Record<string, unknown>;

/** Resolves when the token is good and throws with the reason when it is not. */
export function createOidcVerifier(options: OidcOptions): (authorization: string | undefined) => Promise<void> {
  const send = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  let keys = new Map<string, KeyObject>();
  let keysUntil = 0;
  let askedAt = Number.NEGATIVE_INFINITY;

  async function loadKeys(): Promise<void> {
    askedAt = now();
    const response = await send(options.keysUrl ?? GOOGLE_KEYS, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`Google's keys cannot be loaded (${response.status})`);
    const body = (await response.json()) as { keys?: Array<Record<string, unknown>> };
    const next = new Map<string, KeyObject>();
    for (const jwk of body.keys ?? []) {
      if (jwk['kty'] === 'RSA' && typeof jwk['kid'] === 'string') {
        next.set(jwk['kid'], createPublicKey({ key: jwk, format: 'jwk' }));
      }
    }
    if (!next.size) throw new Error("Google's key list is empty");
    keys = next;
    const maxAge = /max-age=(\d+)/.exec(response.headers.get('cache-control') ?? '')?.[1];
    keysUntil = now() + (maxAge ? Number(maxAge) * 1000 : KEEP_KEYS_MS);
  }

  async function keyFor(id: unknown): Promise<KeyObject> {
    const known = keys.get(String(id));
    if (known && now() < keysUntil) return known;
    if (now() - askedAt >= ASK_AGAIN_MS || !keys.size) {
      try {
        await loadKeys();
      } catch (error) {
        // a key that was good an hour ago is better than losing refunds while Google's key server is down
        if (known) return known;
        throw error;
      }
    }
    const key = keys.get(String(id));
    if (!key) throw new Error('token is signed with an unknown key');
    return key;
  }

  return async (authorization) => {
    const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i.exec(authorization ?? '')?.[1];
    if (!token) throw new Error('message carries no token');
    const [header, payload, signature] = token.split('.');
    const { alg, kid } = json(header);
    if (alg !== 'RS256') throw new Error('token uses an unexpected algorithm');
    const key = await keyFor(kid);
    if (!verify('sha256', Buffer.from(`${header}.${payload}`), key, Buffer.from(signature ?? '', 'base64url'))) {
      throw new Error('token has a wrong signature');
    }
    const claims: Claims = json(payload);
    const seconds = now() / 1000;
    if (!ISSUERS.includes(claims.iss)) throw new Error('token was not issued by Google');
    if (claims.aud !== options.audience) throw new Error('token is for another audience');
    if (typeof claims.exp !== 'number' || claims.exp < seconds - SKEW_S) throw new Error('token has ended');
    if (typeof claims.iat !== 'number' || claims.iat > seconds + SKEW_S) throw new Error('token is from the future');
    if (claims.email !== options.serviceAccount || claims.email_verified !== true) {
      throw new Error('token belongs to another account');
    }
  };
}
