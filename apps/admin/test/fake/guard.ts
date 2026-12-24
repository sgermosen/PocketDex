/** Who is asking? Checks token, signature, clock, nonce and role exactly as the contract describes them. */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { ApiError, ApiErrorCode, GameErrorCode } from '@game/core';
import { ADMIN_ACCESS, adminMay, canonicalRequest, HEADERS, SIGNATURE_WINDOW_MS } from '@game/core';
import type { FakeStaff, Store } from './store.ts';

export class Refusal extends Error {
  readonly status: number;
  readonly body: ApiError;
  constructor(status: number, code: ApiErrorCode | GameErrorCode, message: string, more: Partial<ApiError> = {}) {
    super(message);
    this.status = status;
    this.body = { error: code, message, ...more };
  }
}

export interface PlainRequest {
  method: string;
  /** Path with query. */
  url: string;
  headers: Record<string, string | undefined>;
  body: string;
}

export type GuardedRoute = keyof typeof ADMIN_ACCESS;

const same = (a: string, b: string): boolean =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function whoAsks(store: Store, request: PlainRequest, route: GuardedRoute): { staff: FakeStaff; token: string } {
  const token = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1] ?? '';
  const session = store.sessions.get(token);
  const staff = store.staff.find((s) => s.id === session?.staffId);
  if (!session || !staff || staff.disabled || session.expiresAt < store.now())
    throw new Refusal(401, 'session', 'Please sign in again.');

  const timestamp = request.headers[HEADERS.timestamp] ?? '';
  const nonce = request.headers[HEADERS.nonce] ?? '';
  if (!/^\d+$/.test(timestamp) || Math.abs(Number(timestamp) - store.now()) > SIGNATURE_WINDOW_MS)
    throw new Refusal(401, 'clock', 'The clock of this computer is wrong.');
  const bodyHash = request.body ? createHash('sha256').update(request.body).digest('hex') : '';
  const text = canonicalRequest(request.method, request.url, timestamp, nonce, bodyHash);
  const expected = createHmac('sha256', session.secret).update(text).digest('base64url');
  if (!same(expected, request.headers[HEADERS.signature] ?? ''))
    throw new Refusal(401, 'signature', 'The signature does not fit.');
  if (nonce.length < 16 || store.nonces.has(`${token}:${nonce}`))
    throw new Refusal(401, 'replay', 'This request was sent before.');
  store.nonces.add(`${token}:${nonce}`);

  const firstSteps = staff.mustChangePassword || !staff.otp;
  const allowedBefore: readonly GuardedRoute[] = [
    'GET /admin/api/me',
    'POST /admin/api/logout',
    'POST /admin/api/password',
    'POST /admin/api/otp/setup',
    'POST /admin/api/otp/confirm',
  ];
  if (firstSteps && !allowedBefore.includes(route))
    throw new Refusal(403, 'forbidden', 'Finish the first steps of your account.');
  if (!adminMay(staff.role, route))
    throw new Refusal(403, 'forbidden', `This needs the role "${ADMIN_ACCESS[route]}".`);
  return { staff, token };
}
