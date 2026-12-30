/** One way to say no. Every error leaves the server as { error, message, retryAfter? }. */
import type { ApiError, ApiErrorCode, GameErrorCode } from '@game/core';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { sqlState } from '../db/index.ts';
import { PasswordsBusy } from '../lib/passwords.ts';

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly extra: Omit<ApiError, 'error' | 'message'>;

  constructor(status: number, code: string, message: string, extra: Omit<ApiError, 'error' | 'message'> = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

/** Status and default text of each code. The app shows its own translated texts; these are for developers. */
const TABLE: Record<ApiErrorCode, [status: number, message: string]> = {
  invalid: [400, 'The request does not have the expected form'],
  privacy: [400, 'Positions, addresses and places never leave the phone'],
  tooLarge: [413, 'The request is too large'],
  notFound: [404, 'Not found'],
  conflict: [409, 'This has changed in the meantime. Load it again'],
  slowDown: [429, 'Too many requests. Wait a moment'],
  busy: [503, 'The server is busy. Try again in a moment'],
  internal: [500, 'Something went wrong on the server'],
  session: [401, 'Log in again'],
  clock: [401, 'The clock of this device is wrong'],
  signature: [401, 'The signature of this request is wrong'],
  replay: [401, 'This request was already used'],
  integrity: [403, 'This needs the original app on a genuine device'],
  challenge: [403, 'This challenge is unknown, used or too old'],
  work: [403, 'Solve a work challenge first'],
  suspended: [403, 'This player is paused. Write to the support team'],
  outdated: [426, 'This app is too old. There is a newer one in the store'],
  credentials: [401, 'The email address or the password is wrong'],
  notAdult: [403, 'A grown-up has to create the family account'],
  emailTaken: [409, 'This address cannot be used. If you have an account, log in or ask for a new password'],
  weakPassword: [400, 'Choose a better password'],
  emailUnverified: [403, 'Confirm your email address first'],
  token: [400, 'This link is wrong, used or too old'],
  code: [403, 'This code is wrong, used or too old'],
  familyFull: [409, 'This family has no free place'],
  alreadyImported: [409, 'This player already took over a save'],
  importRefused: [422, 'This save cannot be taken over'],
  purchasesOff: [403, 'Purchases are switched off for this family'],
  monthlyCap: [403, 'This would go over the monthly limit of the family'],
  offerUnavailable: [409, 'This offer is not available'],
  receiptRefused: [422, 'The store does not confirm this receipt'],
  receiptUsed: [409, 'This receipt was already used'],
  receiptPending: [503, 'The store has not confirmed the payment yet'],
};

/** `throw refuse('notFound')`. */
export const refuse = (code: ApiErrorCode, message?: string, extra?: HttpError['extra']): HttpError =>
  new HttpError(TABLE[code][0], code, message ?? TABLE[code][1], extra);

/** For grown-ups only. Uses the same code as the rules engine. */
export const parentOnly = (message = 'Only a grown-up can do this'): HttpError =>
  new HttpError(403, 'parentOnly', message);

/** A command that the rules engine refused, as an HTTP answer. */
export const refuseGame = (error: GameErrorCode, message: string): HttpError =>
  new HttpError(
    error === 'notFound'
      ? 404
      : error === 'parentOnly' || error === 'forbidden'
        ? 403
        : error === 'invalid'
          ? 400
          : 409,
    error,
    message,
  );

/** Lock timeout, statement timeout, too many connections: the caller may simply try again. */
const DATABASE_BUSY = new Set(['55P03', '57014', '53300', '40P01', '40001', '57P03', '08006']);

/** What somebody outside may know about an error. null: our mistake, which belongs into the log. */
export function toHttpError(error: unknown): HttpError | null {
  if (error instanceof HttpError) return error;
  if (error instanceof ZodError) {
    const first = error.issues[0];
    // the path helps developers; the value could be personal and is left out
    return refuse('invalid', first ? `${first.path.join('.') || 'body'}: ${first.message}` : undefined);
  }
  if (error instanceof PasswordsBusy || DATABASE_BUSY.has(sqlState(error) ?? ''))
    return refuse('busy', undefined, { retryAfter: 2 });
  const fastify = error as Partial<FastifyError>;
  if (fastify.code === 'FST_ERR_CTP_BODY_TOO_LARGE') return refuse('tooLarge');
  if (fastify.statusCode && fastify.statusCode >= 400 && fastify.statusCode < 500) {
    return new HttpError(fastify.statusCode, fastify.statusCode === 404 ? 'notFound' : 'invalid', TABLE.invalid[1]);
  }
  return null;
}

export function sendError(error: unknown, request: FastifyRequest, reply: FastifyReply): FastifyReply {
  const known = toHttpError(error);
  if (!known) request.log.error({ err: error, route: request.routeOptions.url }, 'unexpected error');
  const e = known ?? refuse('internal', `Something went wrong on the server (reference ${request.id})`);
  if (e.extra.retryAfter) reply.header('retry-after', String(e.extra.retryAfter));
  const body: ApiError = { error: e.code, message: e.message, ...e.extra };
  return reply.code(e.status).header('cache-control', 'no-store').type('application/json; charset=utf-8').send(body);
}
