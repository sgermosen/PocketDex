/** Everything that can go wrong with a request, in a shape that the pages can explain to a person. */
import type { ApiError, ApiErrorCode } from '@game/core';

export type FailureKind =
  /** No answer at all: offline, server down, proxy error. */
  | 'offline'
  /** The session has ended or was revoked. */
  | 'session'
  /** The role does not allow it. */
  | 'forbidden'
  | 'notFound'
  /** Somebody else was faster. */
  | 'conflict'
  | 'tooMany'
  /** The server refused the input. */
  | 'refused'
  /** The server broke. */
  | 'server'
  /** Not the network at all: a mistake in this console. */
  | 'bug';

export type Problem = NonNullable<ApiError['problems']>[number];

const KINDS: Record<number, FailureKind> = {
  401: 'session',
  403: 'forbidden',
  404: 'notFound',
  409: 'conflict',
  412: 'conflict',
  429: 'tooMany',
};

/** Stands for a mistake in this console, where no server was involved. */
const BUG = -1;

/** Refusals about what somebody has typed, although they share their status with an ended session or a missing right. */
const ABOUT_INPUT: readonly ApiErrorCode[] = ['credentials', 'weakPassword', 'token', 'code'];

function kindOf(status: number, code: string): FailureKind {
  if (status === BUG) return 'bug';
  if (status === 0) return 'offline';
  if ((ABOUT_INPUT as readonly string[]).includes(code)) return 'refused';
  return KINDS[status] ?? (status >= 500 ? 'server' : 'refused');
}

export class Failure extends Error {
  readonly kind: FailureKind;
  readonly status: number;
  readonly code: string;
  readonly retryAfter: number | undefined;
  readonly problems: Problem[];

  constructor(status: number, body: Partial<ApiError> = {}) {
    super(body.message ?? '');
    this.name = 'Failure';
    this.status = status;
    this.code = body.error ?? '';
    this.retryAfter = body.retryAfter;
    this.problems = Array.isArray(body.problems) ? body.problems : [];
    this.kind = kindOf(status, this.code);
  }
}

export const isAbort = (error: unknown): boolean => error instanceof DOMException && error.name === 'AbortError';

export function asFailure(error: unknown): Failure {
  if (error instanceof Failure) return error;
  console.error(error);
  return new Failure(BUG, { message: error instanceof Error ? error.message : String(error) });
}
