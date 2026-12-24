/** Signed requests, exactly as packages/core/src/api.ts describes them. */
import { canonicalRequest, HEADERS, SIGNATURE_WINDOW_MS } from '@game/core';
import type { FastifyRequest } from 'fastify';
import type { Queryable } from '../db/index.ts';
import { hmac, safeEqual, sha256 } from '../lib/crypto.ts';
import { refuse } from './errors.ts';

export interface SignedRequest {
  method: string;
  /** Path with query, as it was sent. */
  path: string;
  /** Lowercase hex SHA-256 of the raw body, '' when there is none. */
  bodyHash: string;
  token: string;
  /** Epoch milliseconds as text. */
  timestamp: string;
  nonce: string;
  signature: string;
}

const header = (request: FastifyRequest, name: string): string => {
  const value = request.headers[name];
  return typeof value === 'string' ? value : '';
};

export function bearerToken(request: FastifyRequest): string {
  const token = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(header(request, 'authorization'))?.[1];
  if (!token) throw refuse('session');
  return token;
}

export const readSignature = (request: FastifyRequest): SignedRequest => ({
  method: request.method,
  path: request.raw.url ?? request.url,
  bodyHash: request.bodyHash,
  token: bearerToken(request),
  timestamp: header(request, HEADERS.timestamp),
  nonce: header(request, HEADERS.nonce),
  signature: header(request, HEADERS.signature),
});

/** Throws 'clock' or 'signature'. Returns the hash that an integrity proof has to cover. */
export function checkSignature(signed: SignedRequest, secret: string, now: number): Buffer {
  if (!/^\d{13}$/.test(signed.timestamp) || !/^[A-Za-z0-9_-]{16,64}$/.test(signed.nonce)) throw refuse('signature');
  if (Math.abs(now - Number(signed.timestamp)) > SIGNATURE_WINDOW_MS) throw refuse('clock');
  const text = canonicalRequest(signed.method, signed.path, signed.timestamp, signed.nonce, signed.bodyHash);
  if (!safeEqual(hmac(secret, text).toString('base64url'), signed.signature)) throw refuse('signature');
  return sha256(text);
}

/** Every nonce works once per session. It is remembered for as long as its timestamp would be accepted. */
export async function takeNonce(db: Queryable, sessionId: string, signed: SignedRequest): Promise<void> {
  const expires = Number(signed.timestamp) + SIGNATURE_WINDOW_MS + 60_000;
  const { count } = await db.query(
    'INSERT INTO nonces (session_id, nonce, expires_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
    [sessionId, signed.nonce, expires],
  );
  if (count === 0) throw refuse('replay');
}

declare module 'fastify' {
  interface FastifyRequest {
    /** Lowercase hex SHA-256 of the raw body, '' when there is none. */
    bodyHash: string;
  }
}
