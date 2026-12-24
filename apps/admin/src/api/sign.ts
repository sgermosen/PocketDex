/** Signs every request exactly as described in packages/core/src/api.ts, with the browser's own WebCrypto. */
import { canonicalRequest, HEADERS } from '@game/core';

export interface SigningKey {
  token: string;
  secret: string;
}

export interface SigningOptions {
  /** Epoch milliseconds of the server, see clock.ts. */
  now?: number;
  nonce?: string;
}

const encoder = new TextEncoder();

export function base64url(bytes: ArrayBuffer | Uint8Array): string {
  let text = '';
  for (const byte of new Uint8Array(bytes)) text += String.fromCharCode(byte);
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const newNonce = (): string => base64url(crypto.getRandomValues(new Uint8Array(18)));

/** WebCrypto only exists on https pages and on localhost. */
export const canSign = (): boolean => typeof crypto !== 'undefined' && crypto.subtle !== undefined;

async function hmac(secret: string, message: string): Promise<string> {
  const algorithm = { name: 'HMAC', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), algorithm, false, ['sign']);
  return base64url(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

/** Headers that prove who sends this request. `url` is the path with its query, `body` the exact text that is sent. */
export async function signedHeaders(
  key: SigningKey,
  method: string,
  url: string,
  body: string,
  options: SigningOptions = {},
): Promise<Record<string, string>> {
  const timestamp = String(options.now ?? Date.now());
  const nonce = options.nonce ?? newNonce();
  const bodyHash = body ? await sha256Hex(body) : '';
  return {
    authorization: `Bearer ${key.token}`,
    [HEADERS.timestamp]: timestamp,
    [HEADERS.nonce]: nonce,
    [HEADERS.signature]: await hmac(key.secret, canonicalRequest(method, url, timestamp, nonce, bodyHash)),
  };
}
