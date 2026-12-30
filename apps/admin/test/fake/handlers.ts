/** What the server does for every admin route, on the data in memory. The types come from the contract. */
import { randomBytes, randomInt } from 'node:crypto';
import { checkLive, content, rawContent } from '@game/content';
import type {
  AdminRouteId,
  Grant,
  Page,
  PauseReason,
  PauseRequest,
  RouteBody,
  RouteParams,
  RouteQuery,
  RouteReply,
} from '@game/core';
import { ADMIN_ROLES, HOUR, MINUTE, needsSecondPerson, PASSWORD_LENGTH, PAUSE_REASONS } from '@game/core';
import { DEMO_CODE } from '../../src/pages/sign-in/demo-accounts.ts';
import { Refusal } from './guard.ts';
import type { FakeStaff, Store } from './store.ts';
import { log } from './store.ts';
import { appLink, fitsNow, newSecret } from './totp.ts';
import type { FakePlayer } from './world.ts';
import { applyCommand, rowOf, uuid } from './world.ts';

export interface Call<R extends AdminRouteId> {
  store: Store;
  /** The person who asks. Nobody yet for the login. */
  staff: FakeStaff;
  token: string;
  body: RouteBody<R>;
  params: RouteParams<R>;
  query: Partial<NonNullable<RouteQuery<R>>>;
}
type Handlers = { [R in AdminRouteId]: (call: Call<R>) => RouteReply<R> };

const PAGE = 25;
const RISK_FROM = 40;
const TRIES = 5;

function page<T>(rows: readonly T[], cursor: string | undefined): Page<T> {
  const start = Number(cursor ?? 0) || 0;
  const more = start + PAGE < rows.length;
  return { rows: rows.slice(start, start + PAGE), ...(more ? { next: String(start + PAGE) } : {}) };
}

const need = <T>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Refusal(404, 'notFound', `${what} does not exist.`);
  return value;
};
const playerOf = (store: Store, id: string): FakePlayer =>
  need(
    store.players.find((p) => p.state.id === id),
    'This player',
  );
const reasonOf = (text: unknown): string => {
  if (typeof text !== 'string' || text.trim().length < 5)
    throw new Refusal(400, 'invalid', 'A reason with at least 5 characters is needed.');
  return text.trim();
};

function give(store: Store, playerId: string, grants: Grant[], reason: string): void {
  const problem = applyCommand(
    playerOf(store, playerId),
    { type: 'sys.grant', grants, reason: `support:${reason}` },
    store.now(),
    store.live,
  );
  if (problem) throw new Refusal(400, 'invalid', problem);
}

/** What goes over any other reason, also while somebody is paused already. */
const isWorse = (why: PauseReason): boolean => why === 'takenOver' || why === 'danger';

/** One letter for each grown-up, none when nothing changes, and none about a danger. */
function changePause(
  store: Store,
  players: FakePlayer[],
  request: PauseRequest,
  family = false,
): { letters: number; why?: PauseReason } {
  if (request.suspended && !PAUSE_REASONS.includes(request.why))
    throw new Refusal(400, 'invalid', 'why: choose one of the reasons');
  if (request.suspended && isWorse(request.why)) {
    const worse = players.filter((p) => p.pause && p.pause.why !== request.why);
    // a danger stays one
    const renamed = worse.filter((p) => p.pause?.why !== 'danger');
    for (const p of renamed) p.pause = { ...p.pause!, why: request.why };
    if (worse.length && !renamed.length) return { letters: 0, why: 'danger' };
    if (renamed.length) return { letters: request.why === 'danger' ? 0 : adultsOf(store, renamed), why: request.why };
  }
  const those = players.filter((p) => p.suspended !== request.suspended);
  const why = request.suspended ? request.why : those.find((p) => p.pause?.why)?.pause?.why;
  for (const p of those) {
    p.suspended = request.suspended;
    delete p.pause;
    if (request.suspended) p.pause = { at: store.now(), why: request.why, ...(family ? { family } : {}) };
  }
  return { letters: why && why !== 'danger' ? adultsOf(store, those) : 0, ...(why ? { why } : {}) };
}
const adultsOf = (store: Store, [one]: FakePlayer[]): number =>
  store.players.filter((p) => p.role === 'adult' && p.familyId === one?.familyId).length;

const publicStaff = (s: FakeStaff) => ({
  id: s.id,
  email: s.email,
  role: s.role,
  otp: s.otp,
  disabled: s.disabled,
  createdAt: s.createdAt,
});

/** Four groups of letters that cannot be mistaken for each other, as people read them aloud. */
const newPassword = (): string =>
  Array.from({ length: 4 }, () =>
    Array.from({ length: 5 }, () => 'BCDFGHJKMNPQRSTVWXYZ23456789'[randomInt(28)]).join(''),
  ).join('-');

function endSessions(store: Store, staffId: string, except?: string): void {
  for (const [token, session] of store.sessions)
    if (session.staffId === staffId && token !== except) store.sessions.delete(token);
}

function codeFits(store: Store, staff: FakeStaff, code: string): boolean {
  if (code === DEMO_CODE || (staff.secret && fitsNow(staff.secret, code, store.now()))) return true;
  const used = staff.recoveryCodes.indexOf(code.toUpperCase());
  if (used >= 0) staff.recoveryCodes.splice(used, 1);
  return used >= 0;
}

export const handlers: Handlers = {
  'POST /admin/api/login': ({ store, body }) => {
    const wrong = new Refusal(401, 'credentials', 'Email, password or code is not right.');
    const staff = store.staff.find((s) => s.email === body.email?.trim().toLowerCase());
    if (!staff || staff.disabled) throw wrong;
    if (staff.lockedUntil > store.now())
      throw new Refusal(429, 'slowDown', 'Too many wrong tries.', {
        retryAfter: Math.ceil((staff.lockedUntil - store.now()) / 1000),
      });
    if (staff.password !== body.password || (staff.otp && !codeFits(store, staff, body.otp ?? ''))) {
      staff.wrongTries++;
      if (staff.wrongTries >= TRIES) Object.assign(staff, { wrongTries: 0, lockedUntil: store.now() + 15 * MINUTE });
      log(store, staff.email, 'login.failed', undefined, {
        reason: staff.password === body.password ? 'code' : 'password',
      });
      throw wrong;
    }
    staff.wrongTries = 0;
    const session = {
      token: randomBytes(24).toString('base64url'),
      secret: randomBytes(32).toString('base64url'),
      staffId: staff.id,
      expiresAt: store.now() + 8 * HOUR,
    };
    store.sessions.set(session.token, session);
    log(store, staff.email, 'login');
    return {
      token: session.token,
      secret: session.secret,
      expiresAt: session.expiresAt,
      email: staff.email,
      role: staff.role,
      needsOtpSetup: !staff.otp,
      needsPasswordChange: staff.mustChangePassword,
    };
  },
  'POST /admin/api/logout': ({ store, staff, token }) => {
    store.sessions.delete(token);
    log(store, staff.email, 'logout');
    return { ok: true };
  },
  'GET /admin/api/me': ({ staff }) => ({
    email: staff.email,
    role: staff.role,
    needsOtpSetup: !staff.otp,
    needsPasswordChange: staff.mustChangePassword,
  }),
  'POST /admin/api/otp/setup': ({ staff }) => {
    staff.newSecret = newSecret();
    return { secret: staff.newSecret, uri: appLink(staff.newSecret, staff.email, 'Mirabrilla Console') };
  },
  'POST /admin/api/otp/confirm': ({ store, staff, token, body }) => {
    if (staff.otp && body.password !== staff.password)
      throw new Refusal(401, 'credentials', 'The current password is not right.');
    if (!staff.newSecret || !(body.otp === DEMO_CODE || fitsNow(staff.newSecret, body.otp, store.now())))
      throw new Refusal(403, 'code', 'This code does not fit.');
    staff.secret = staff.newSecret;
    delete staff.newSecret;
    staff.otp = true;
    staff.recoveryCodes = Array.from({ length: 10 }, () =>
      randomBytes(5)
        .toString('hex')
        .toUpperCase()
        .replace(/(.{5})/, '$1-'),
    );
    endSessions(store, staff.id, token);
    log(store, staff.email, 'otp.linked');
    return { recoveryCodes: [...staff.recoveryCodes] };
  },
  'POST /admin/api/password': ({ store, staff, token, body }) => {
    if (body.current !== staff.password) throw new Refusal(401, 'credentials', 'The current password is not right.');
    if (body.next.length < PASSWORD_LENGTH.min || new Set(body.next).size < 4)
      throw new Refusal(400, 'weakPassword', 'Please choose a longer password with more different characters.');
    staff.password = body.next;
    staff.mustChangePassword = false;
    endSessions(store, staff.id, token);
    log(store, staff.email, 'password.changed');
    return { ok: true };
  },
  'GET /admin/api/metrics': ({ store, query }) => store.metrics.of(Number(query.days ?? 30) || 30),
  'GET /admin/api/health': ({ store }) => ({
    ok: true,
    version: '0.1.0',
    db: true,
    uptimeS: Math.round((store.now() - store.startedAt) / 1000),
    integrityMode: 'dev',
    storeProviders: ['sandbox'],
    jobs: [
      { name: 'seeds', lastRun: store.now() - 7 * MINUTE, ok: true },
      { name: 'metrics', lastRun: store.now() - 11 * MINUTE, ok: true },
      { name: 'risk', lastRun: store.now() - 52 * MINUTE, ok: true, detail: '172 players checked' },
      { name: 'mail', lastRun: store.now() - 2 * MINUTE, ok: true },
      {
        name: 'store-refunds',
        lastRun: store.now() - 31 * HOUR,
        ok: false,
        detail: 'The store did not answer in time, next try in 6 minutes',
      },
      { name: 'cleanup', lastRun: store.now() - 5 * HOUR, ok: true, detail: '14 expired sessions removed' },
    ],
  }),
  'GET /admin/api/players': ({ store, query }) => {
    const words = (query.query ?? '').trim().toLowerCase();
    const fits = (p: FakePlayer): boolean =>
      !words ||
      p.email === words ||
      p.state.profile.nickname.toLowerCase().includes(words) ||
      (words.length >= 4 && (p.state.id.startsWith(words) || p.familyId.startsWith(words)));
    return page(store.players.filter(fits).map(rowOf), query.cursor);
  },
  'GET /admin/api/players/:id': ({ store, params }) => {
    const p = playerOf(store, params.id);
    const family = store.players.filter((q) => q.familyId === p.familyId);
    return {
      ...rowOf(p),
      household: {
        players: family.length,
        playing: family.filter((q) => !q.suspended).length,
        paused: family.some((q) => q.pause?.family),
      },
      state: p.state,
      friends: p.friends,
      orders: store.orders.filter((o) => o.forPlayerId === params.id),
      ledger: p.ledger,
      signals: p.signals,
      devices: p.devices,
    };
  },
  'POST /admin/api/players/:id/grant': ({ store, staff, params, body }) => {
    const reason = reasonOf(body.reason);
    playerOf(store, params.id);
    if (!body.grants?.length) throw new Refusal(400, 'invalid', 'Nothing to give.');
    const status = needsSecondPerson(body.grants, content) ? 'pending' : 'granted';
    if (status === 'granted') give(store, params.id, body.grants, reason);
    else
      store.pending.unshift({
        id: uuid(store.rng),
        playerId: params.id,
        requestedBy: staff.email,
        createdAt: store.now(),
        grants: body.grants,
        reason,
      });
    log(store, staff.email, 'player.grant', params.id, { grants: body.grants, reason, status });
    return { status };
  },
  'POST /admin/api/players/:id/suspend': ({ store, staff, params, body }) => {
    const reason = reasonOf(body.reason);
    const { letters, why } = changePause(store, [playerOf(store, params.id)], body);
    log(store, staff.email, body.suspended ? 'player.suspend' : 'player.resume', params.id, { reason, why, letters });
    return { ok: true, letters };
  },
  'POST /admin/api/players/:id/suspend-family': ({ store, staff, params, body }) => {
    const reason = reasonOf(body.reason);
    const { familyId } = playerOf(store, params.id);
    const those = store.players.filter(
      (p) => p.familyId === familyId && (p.pause?.family || (body.suspended && !p.suspended)),
    );
    const { letters, why } = changePause(store, those, body, true);
    for (const p of those)
      log(store, staff.email, body.suspended ? 'family.suspend' : 'family.resume', p.state.id, {
        reason,
        why,
        letters,
      });
    return { ok: true, letters };
  },
  'GET /admin/api/grants': ({ store }) => store.pending,
  'POST /admin/api/grants/:id': ({ store, staff, params, body }) => {
    const grant = need(
      store.pending.find((g) => g.id === params.id),
      'This grant',
    );
    if (body.approve && grant.requestedBy === staff.email)
      throw new Refusal(403, 'forbidden', 'A second person has to approve this.');
    if (body.approve) give(store, grant.playerId, grant.grants, grant.reason);
    store.pending = store.pending.filter((g) => g !== grant);
    log(store, staff.email, body.approve ? 'grant.approve' : 'grant.reject', grant.playerId, {
      grants: grant.grants,
      reason: grant.reason,
      requestedBy: grant.requestedBy,
    });
    return { ok: true };
  },
  'GET /admin/api/risk': ({ store }) =>
    store.players
      .filter((p) => p.suspended || (p.risk >= RISK_FROM && !p.cleared))
      .sort(
        (a, b) =>
          Number(a.suspended) - Number(b.suspended) ||
          (a.suspended ? (a.pause?.at ?? 0) - (b.pause?.at ?? 0) : b.risk - a.risk),
      )
      .map((p) => ({ ...rowOf(p), signals: p.signals })),
  'POST /admin/api/risk/:id': ({ store, staff, params, body }) => {
    const note = reasonOf(body.note);
    const player = playerOf(store, params.id);
    if (body.decision === 'clear') {
      Object.assign(player, { cleared: true, risk: 0 });
      log(store, staff.email, 'risk.clear', params.id, { note });
      return { ok: true, letters: 0 };
    }
    const { letters, why } = changePause(store, [player], { suspended: true, reason: note, why: body.why });
    log(store, staff.email, 'risk.suspend', params.id, { note, why, letters });
    return { ok: true, letters };
  },
  'GET /admin/api/orders': ({ store, query }) =>
    page(
      store.orders.filter((o) => !query.status || o.status === query.status),
      query.cursor,
    ),
  'POST /admin/api/orders/:id/refund': ({ store, staff, params, body }) => {
    const reason = reasonOf(body.reason);
    const order = need(
      store.orders.find((o) => o.id === params.id),
      'This order',
    );
    // The store may have been faster: then the content is already gone.
    if (order.status === 'refunded') return { ...order };
    if (order.status !== 'granted' && order.status !== 'paid')
      throw new Refusal(409, 'conflict', 'This order was not paid');
    const offer = need(
      rawContent.offers.find((o) => o.id === order.offerId),
      'This offer',
    );
    if (order.status === 'granted' && order.forPlayerId)
      applyCommand(
        playerOf(store, order.forPlayerId),
        { type: 'sys.revoke', grants: offer.grants, reason: `refund:${order.id}` },
        store.now(),
        store.live,
      );
    Object.assign(order, { status: 'refunded', note: 'refunded by support' });
    log(store, staff.email, 'order.refund', order.id, { reason });
    return { ...order };
  },
  'GET /admin/api/live': ({ store }) => store.live,
  'PUT /admin/api/live': ({ store, staff, body }) => {
    if (body.version !== store.live.version)
      throw new Refusal(409, 'conflict', `Version ${store.live.version} was published in the meantime.`);
    // the check of the page once more, because nobody may trust a browser
    const problems = checkLive(body, rawContent, store.now()).errors;
    if (problems.length) throw new Refusal(400, 'invalid', 'The content check has found problems.', { problems });
    store.live = { ...body, version: body.version + 1 };
    log(store, staff.email, 'live.publish', 'live', { version: store.live.version });
    return store.live;
  },
  'GET /admin/api/audit': ({ store, query }) => page(store.audit, query.cursor),
  'GET /admin/api/staff': ({ store }) => store.staff.map(publicStaff),
  'POST /admin/api/staff': ({ store, staff, body }) => {
    const email = body.email?.trim().toLowerCase();
    if (!/^\S+@\S+$/.test(email ?? '') || !ADMIN_ROLES.includes(body.role))
      throw new Refusal(400, 'invalid', 'Email or role is not right.');
    if (store.staff.some((s) => s.email === email))
      throw new Refusal(409, 'emailTaken', 'This address already has an account.');
    const oneTimePassword = newPassword();
    const member: FakeStaff = {
      id: uuid(store.rng),
      email,
      role: body.role,
      otp: false,
      disabled: false,
      createdAt: store.now(),
      password: oneTimePassword,
      recoveryCodes: [],
      mustChangePassword: true,
      wrongTries: 0,
      lockedUntil: 0,
    };
    store.staff.push(member);
    log(store, staff.email, 'staff.create', member.id, { role: body.role });
    return { member: publicStaff(member), oneTimePassword };
  },
  'PATCH /admin/api/staff/:id': ({ store, staff, params, body }) => {
    const member = need(
      store.staff.find((s) => s.id === params.id),
      'This person',
    );
    const losesOwner = member.role === 'owner' && (body.disabled || (body.role && body.role !== 'owner'));
    if (losesOwner && store.staff.filter((s) => s.role === 'owner' && !s.disabled).length < 2)
      throw new Refusal(409, 'conflict', 'The last owner has to stay.');
    if (member === staff) throw new Refusal(403, 'forbidden', 'Another owner has to change your account.');
    const oneTimePassword = body.newPassword ? newPassword() : undefined;
    if (body.role) member.role = body.role;
    if (body.disabled !== undefined) member.disabled = body.disabled;
    if (body.resetOtp) Object.assign(member, { otp: false, secret: undefined, recoveryCodes: [] });
    if (oneTimePassword) Object.assign(member, { password: oneTimePassword, mustChangePassword: true });
    if (body.role || body.disabled || body.resetOtp || oneTimePassword) endSessions(store, member.id);
    log(store, staff.email, 'staff.change', member.id, body);
    return { ...publicStaff(member), ...(oneTimePassword ? { oneTimePassword } : {}) };
  },
  'GET /admin/api/assets': ({ store }) => store.assets.manifest,
};
