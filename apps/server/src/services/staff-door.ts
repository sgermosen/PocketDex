/** The door of the operations console: who gets a session, and what a session is good for. */
import { setImmediate as nextTurn } from 'node:timers/promises';
import type { AdminLoginRequest, AdminRole, AdminSession, RouteId } from '@game/core';
import { ADMIN_ACCESS, adminMay, HOUR } from '@game/core';
import type { Tx } from '../db/index.ts';
import { HttpError, refuse } from '../http/errors.ts';
import type { Attempts, Counted } from '../http/limits.ts';
import type { Guard } from '../http/route.ts';
import { checkSignature, takeNonce } from '../http/signature.ts';
import type { Background } from '../lib/background.ts';
import { checkOtp, cleanCode, newOtpSecret } from '../lib/codes.ts';
import type { Lookup } from '../lib/crypto.ts';
import { randomToken, tokenHash } from '../lib/crypto.ts';
import { newId } from '../lib/ids.ts';
import type { Passwords } from '../lib/passwords.ts';
import { normalEmail } from './accounts.ts';
import type { AuditLog } from './audit.ts';
import type { Base } from './base.ts';
import type { StaffRow } from './staff-table.ts';
import { aboutMe, addressOf, otpContext, STAFF_COLUMNS } from './staff-table.ts';

export interface StaffParts {
  base: Base;
  passwords: Passwords;
  attempts: Attempts;
  background: Background;
  audit: AuditLog;
}

/** Who asks. The role is the one of this very moment: a change counts for the next request. */
export interface StaffSession {
  id: string;
  staffId: string;
  email: string;
  role: AdminRole;
}

/** A working day. It never gets longer. */
const SESSION_MS = 8 * HOUR;
const MAX_SESSIONS = 5;

/** Wrong guesses that are allowed: the same address from the same network, then the same address from anywhere. */
const LIMITS = {
  here: { max: 5, windowS: 15 * 60 },
  anywhere: { max: 20, windowS: 60 * 60 },
} as const;

/** All that an account can do until it has an own password and an authenticator app. */
const FIRST_STEPS: ReadonlySet<RouteId> = new Set<RouteId>([
  'GET /admin/api/me',
  'POST /admin/api/logout',
  'POST /admin/api/password',
  'POST /admin/api/otp/setup',
  'POST /admin/api/otp/confirm',
]);

/** What a code has fitted: the app, or one of the recovery codes. */
type Fit = { step: number } | { recovery: string };

const sessionContext = (id: string): string => `staff-session:${id}`;
const isConsoleRoute = (route: RouteId): route is keyof typeof ADMIN_ACCESS => Object.hasOwn(ADMIN_ACCESS, route);
export const forbidden = (message: string): HttpError => new HttpError(403, 'forbidden', message);

/**
 * Behind the lock of whatever a colleague changes: the door has let this request in, and then it waited. Whoever was
 * switched off meanwhile, or got another role or password, has no session any more (staff.ts).
 */
export async function needStillIn(t: Tx, { id }: StaffSession): Promise<void> {
  const rows = await t.query(
    'SELECT 1 FROM staff_sessions s JOIN staff p ON p.id = s.staff_id WHERE s.id = $1 AND NOT p.disabled',
    [id],
  );
  if (!rows.length) throw refuse('session');
}

/** Keyed, because ten letters are few enough to try them all when somebody has a copy of the database. */
export const recoveryHash = (lookup: Lookup, staffId: string, code: string): string =>
  lookup.hash('recovery', `${staffId}\n${cleanCode(code)}`);

/** A one-time password is a code that people read to each other: small letters, spaces and dashes do not matter. */
export const passwordOf = (person: StaffRow | undefined, typed: string): string =>
  person?.must_change ? cleanCode(typed) : typed;

export class StaffDoor {
  private readonly p: StaffParts;
  /** Stands in for an unknown address and for an account without an app, so that they take as long as all others. */
  private readonly nobody: Pick<StaffRow, 'id' | 'otp_enc' | 'otp_step' | 'recovery'>;

  constructor(parts: StaffParts) {
    this.p = parts;
    const id = 'nobody';
    this.nobody = { id, otp_enc: parts.base.vault.seal(newOtpSecret(), otpContext(id)), otp_step: 0, recovery: [] };
  }

  // ---------------------------------------------------------------- every request

  readonly guard: Guard<StaffSession> = async (signed, _network, route) => {
    const { config, db, clock, vault } = this.p.base;
    if (!isConsoleRoute(route)) throw new Error(`${route} is not in ADMIN_ACCESS, so nobody may call it`);
    const now = clock.now();
    const [row] = await db.query<{
      session_id: string;
      secret_enc: string;
      id: string;
      email_enc: string;
      role: AdminRole;
      must_change: boolean;
      linked: boolean;
    }>(
      `SELECT s.id AS session_id, s.secret_enc, p.id, p.email_enc, p.role, p.must_change, p.otp_enc IS NOT NULL AS linked
       FROM staff_sessions s JOIN staff p ON p.id = s.staff_id
       WHERE s.token_hash = $1 AND s.expires_at > $2 AND NOT p.disabled`,
      [tokenHash(signed.token), now],
    );
    if (!row) throw refuse('session');
    checkSignature(signed, vault.open(row.secret_enc, sessionContext(row.session_id)), now);
    await takeNonce(db, row.session_id, signed);
    // only a developer may leave the app for later: the page has a button for it
    const ready = !row.must_change && (row.linked || config.env === 'development');
    if (!ready && !FIRST_STEPS.has(route)) throw forbidden('Finish the first steps of your account');
    if (!adminMay(row.role, route)) throw forbidden(`This needs the role "${ADMIN_ACCESS[route]}"`);
    return { id: row.session_id, staffId: row.id, email: addressOf(vault, row), role: row.role };
  };

  // ---------------------------------------------------------------- the log-in

  /** One answer for everything that is wrong, after the same time. What it was stands only in the audit log. */
  async login(typed: AdminLoginRequest, network: string): Promise<AdminSession> {
    const { base, attempts, background } = this.p;
    const hash = base.lookup.hash('staff', normalEmail(typed.email));
    const here = `staff:here:${hash}:${network}`;
    const limits: Counted[] = [
      [here, LIMITS.here],
      [`staff:any:${hash}`, LIMITS.anywhere],
    ];
    const session = await attempts
      .guess(limits, () => this.enter(hash, typed))
      .catch((error: unknown) => {
        const wait = error instanceof HttpError && error.code === 'slowDown' ? error.extra.retryAfter : undefined;
        if (wait) background.run(() => this.noteLock(hash, wait));
        throw error;
      });
    if (!session) throw refuse('credentials', 'Email, password or code is not right');
    await attempts.clear(here);
    return session;
  }

  /** null when anything was wrong. */
  private async enter(hash: string, typed: AdminLoginRequest): Promise<AdminSession | null> {
    const { base, passwords, background, audit } = this.p;
    const now = base.clock.now();
    const [person] = await base.db.query<StaffRow>(`SELECT ${STAFF_COLUMNS} FROM staff WHERE email_hash = $1`, [hash]);
    const password = passwordOf(person, typed.password);
    // both in every case, so that nobody can measure which of them was right
    const { ok, outdated } = await passwords.verify(password, person?.password_hash ?? null);
    const fit = this.findFit(person, typed.otp ?? '', now);

    // The answer does not wait for this line, and the line waits until the answer has left: a known address would
    // otherwise take longer. An unknown one leaves no line, because people type passwords into the wrong field.
    const wrong = (reason: 'password' | 'code'): null => {
      if (person)
        background.run(async () => {
          await nextTurn();
          await audit.write(base.db, { staff: person.id }, 'login.failed', undefined, { reason });
        });
      return null;
    };
    if (!person || !ok || person.disabled) return wrong('password');
    if (person.password_until !== null && person.password_until <= now) return wrong('password');
    if (person.otp_enc !== null && !fit) return wrong('code');
    const session = await base.db.tx((t) => this.open(t, person, fit));
    if (!session) return wrong('code');
    if (outdated) background.run(() => this.hashAgain(person, password));
    return session;
  }

  private findFit(person: StaffRow | undefined, typed: string, now: number): Fit | null {
    const { vault, lookup } = this.p.base;
    const who = person?.otp_enc ? person : this.nobody;
    const step = checkOtp(vault.open(who.otp_enc!, otpContext(who.id)), typed, now, who.otp_step);
    const recovery = recoveryHash(lookup, who.id, typed);
    if (who === this.nobody) return null;
    if (step !== null) return { step };
    return who.recovery.includes(recovery) ? { recovery } : null;
  }

  /**
   * Takes the code away and begins the session. Everything that was checked before has to be true here as well: a
   * second log-in with the same code, a new password or an unlinked app may have been quicker.
   */
  private async open(t: Tx, person: StaffRow, fit: Fit | null): Promise<AdminSession | null> {
    const { base, audit } = this.p;
    const same = 'id = $1 AND NOT disabled AND password_hash = $2 AND otp_enc IS NOT DISTINCT FROM $3';
    const values = [person.id, person.password_hash, person.otp_enc];
    const take = (set: string, condition: string, value: number | string) =>
      t.query<StaffRow>(`UPDATE staff SET ${set} WHERE ${same} AND ${condition} RETURNING ${STAFF_COLUMNS}`, [
        ...values,
        value,
      ]);
    const [row] =
      fit === null
        ? await t.query<StaffRow>(`SELECT ${STAFF_COLUMNS} FROM staff WHERE ${same} FOR NO KEY UPDATE`, values)
        : 'step' in fit
          ? await take('otp_step = $4', 'otp_step < $4', fit.step)
          : await take('recovery = array_remove(recovery, $4::TEXT)', '$4::TEXT = ANY (recovery)', fit.recovery);
    if (!row) return null;

    const now = base.clock.now();
    const id = newId();
    const token = randomToken();
    const secret = randomToken();
    const expiresAt = now + SESSION_MS;
    await t.query(
      `INSERT INTO staff_sessions (id, token_hash, secret_enc, staff_id, created_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, tokenHash(token), base.vault.seal(secret, sessionContext(id)), row.id, now, expiresAt],
    );
    // the oldest ones make room
    await t.query(
      `DELETE FROM staff_sessions WHERE id IN
         (SELECT id FROM staff_sessions WHERE staff_id = $1 AND id <> $2 ORDER BY created_at DESC, id OFFSET $3)`,
      [row.id, id, MAX_SESSIONS - 1],
    );
    await audit.write(t, { staff: row.id }, 'login');
    return { token, secret, expiresAt, ...aboutMe(base.vault, row) };
  }

  /** The pepper or the cost has changed since this password was chosen. */
  private async hashAgain({ id, password_hash }: StaffRow, password: string): Promise<void> {
    const fresh = await this.p.passwords.hash(password);
    await this.p.base.db.query('UPDATE staff SET password_hash = $2 WHERE id = $1 AND password_hash = $3', [
      id,
      fresh,
      password_hash,
    ]);
  }

  /** One line for each lock, however often somebody goes on trying. */
  private async noteLock(hash: string, seconds: number): Promise<void> {
    const { base, attempts, audit } = this.p;
    const first = await attempts.take(`staff:locked:${hash}`, { max: 1, windowS: seconds }).then(
      () => true,
      () => false,
    );
    if (!first) return;
    const [person] = await base.db.query<Pick<StaffRow, 'id'>>('SELECT id FROM staff WHERE email_hash = $1', [hash]);
    if (person) await audit.write(base.db, { staff: person.id }, 'login.failed', undefined, { reason: 'locked' });
  }
}
