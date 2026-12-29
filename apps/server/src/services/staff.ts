/**
 * The people behind the operations console: how they get in, what they may do, and who is on the team. Whatever
 * somebody changes here is written into the audit log by the same transaction.
 */
import type {
  AdminLoginRequest,
  AdminRole,
  AdminSession,
  RouteBody,
  RouteId,
  RouteReply,
  StaffMember,
} from '@game/core';
import { ADMIN_ACCESS, adminMay, DAY, HOUR } from '@game/core';
import brand from '../../../../brand.json' with { type: 'json' };
import type { Tx } from '../db/index.ts';
import { HttpError, refuse } from '../http/errors.ts';
import type { Attempts, Counted } from '../http/limits.ts';
import type { Guard } from '../http/route.ts';
import { checkSignature, takeNonce } from '../http/signature.ts';
import type { Background } from '../lib/background.ts';
import { checkOtp, cleanCode, newCode, newOtpSecret, otpUri } from '../lib/codes.ts';
import { randomToken, tokenHash } from '../lib/crypto.ts';
import { newId } from '../lib/ids.ts';
import type { Passwords } from '../lib/passwords.ts';
import { passwordProblem } from '../lib/passwords.ts';
import { normalEmail } from './accounts.ts';
import type { AuditLog } from './audit.ts';
import type { Base } from './base.ts';

/** Who asks. The role is the one of this very moment: a change counts for the next request. */
export interface StaffSession {
  id: string;
  staffId: string;
  email: string;
  role: AdminRole;
}

/** Wrong guesses that are allowed. Counted in the database for all processes. */
const LIMITS = {
  /** The same address from the same network, then the same address from anywhere. */
  here: { max: 5, windowS: 15 * 60 },
  anywhere: { max: 20, windowS: 60 * 60 },
  password: { max: 6, windowS: 15 * 60 },
  newApp: { max: 10, windowS: 15 * 60 },
} as const;

/** A working day. It never gets longer. */
const SESSION_MS = 8 * HOUR;
const MAX_SESSIONS = 5;
const ONE_TIME_MS = 7 * DAY;
const RECOVERY_CODES = 10;

/** All that an account can do until it has an own password and an authenticator app. */
const FIRST_STEPS: ReadonlySet<RouteId> = new Set<RouteId>([
  'GET /admin/api/me',
  'POST /admin/api/logout',
  'POST /admin/api/password',
  'POST /admin/api/otp/setup',
  'POST /admin/api/otp/confirm',
]);

interface Row {
  id: string;
  email_enc: string;
  role: AdminRole;
  password_hash: string;
  must_change: boolean;
  password_until: number | null;
  otp_enc: string | null;
  otp_new_enc: string | null;
  otp_step: number;
  recovery: string[];
  disabled: boolean;
  created_at: number;
}
const COLUMNS =
  'id, email_enc, role, password_hash, must_change, password_until, otp_enc, otp_new_enc, otp_step, recovery, disabled, created_at';

/** What a code has fitted: the app, or one of the recovery codes. */
type Fit = { step: number } | { recovery: string };
type Person = { email: string; role: AdminRole };
type Change = RouteBody<'PATCH /admin/api/staff/:id'>;
interface OneTime {
  password: string;
  hash: string;
  until: number;
}

const emailContext = (id: string): string => `staff-email:${id}`;
const otpContext = (id: string): string => `staff-otp:${id}`;
const newOtpContext = (id: string): string => `staff-new-otp:${id}`;
const sessionContext = (id: string): string => `staff-session:${id}`;

const forbidden = (message: string): HttpError => new HttpError(403, 'forbidden', message);
const isConsoleRoute = (route: RouteId): route is keyof typeof ADMIN_ACCESS => Object.hasOwn(ADMIN_ACCESS, route);

/** The addresses of these colleagues by their id. Whoever has gone is missing. */
export async function staffAddresses({ db, vault }: Base, ids: readonly string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const rows = await db.query<Pick<Row, 'id' | 'email_enc'>>(
    'SELECT id, email_enc FROM staff WHERE id::TEXT = ANY($1::TEXT[])',
    [[...new Set(ids)]],
  );
  return new Map(rows.map((r) => [r.id, vault.open(r.email_enc, emailContext(r.id))]));
}

export interface StaffParts {
  base: Base;
  passwords: Passwords;
  attempts: Attempts;
  background: Background;
  audit: AuditLog;
}

export class Staff {
  private readonly p: StaffParts;
  /** Stands in for an unknown address and for an account without an app: they take as long as all others. */
  private readonly nobody: Pick<Row, 'id' | 'otp_enc' | 'otp_step' | 'recovery'>;

  constructor(parts: StaffParts) {
    this.p = parts;
    const id = 'nobody';
    this.nobody = { id, otp_enc: parts.base.vault.seal(newOtpSecret(), otpContext(id)), otp_step: 0, recovery: [] };
  }

  // ---------------------------------------------------------------- every request

  /** `access: services.staff.guard` stands in front of every route of the console. ADMIN_ACCESS says who may pass. */
  readonly guard: Guard<StaffSession> = async (signed, _network, route) => {
    const { config, db, clock, vault } = this.p.base;
    if (!isConsoleRoute(route)) throw new Error(`${route} is not in ADMIN_ACCESS, so nobody may call it`);
    const now = clock.now();
    const [row] = await db.query<{
      id: string;
      secret_enc: string;
      staff_id: string;
      email_enc: string;
      role: AdminRole;
      must_change: boolean;
      linked: boolean;
    }>(
      `SELECT s.id, s.secret_enc, s.staff_id, p.email_enc, p.role, p.must_change, p.otp_enc IS NOT NULL AS linked
       FROM staff_sessions s JOIN staff p ON p.id = s.staff_id
       WHERE s.token_hash = $1 AND s.expires_at > $2 AND NOT p.disabled`,
      [tokenHash(signed.token), now],
    );
    if (!row) throw refuse('session');
    checkSignature(signed, vault.open(row.secret_enc, sessionContext(row.id)), now);
    await takeNonce(db, row.id, signed);
    // only developers may leave the app for later: their page has a button for it
    const ready = !row.must_change && (row.linked || config.env === 'development');
    if (!ready && !FIRST_STEPS.has(route)) throw forbidden('Finish the first steps of your account');
    if (!adminMay(row.role, route)) throw forbidden(`This needs the role "${ADMIN_ACCESS[route]}"`);
    return {
      id: row.id,
      staffId: row.staff_id,
      email: vault.open(row.email_enc, emailContext(row.staff_id)),
      role: row.role,
    };
  };

  // ---------------------------------------------------------------- getting in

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
        const seconds = error instanceof HttpError && error.code === 'slowDown' ? error.extra.retryAfter : undefined;
        if (seconds) background.run(() => this.noteLock(hash, seconds));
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
    const [person] = await base.db.query<Row>(`SELECT ${COLUMNS} FROM staff WHERE email_hash = $1`, [hash]);
    // both in every case, so that nobody can measure which of them was right
    const { ok, outdated } = await passwords.verify(typed.password, person?.password_hash ?? null);
    const fit = this.findFit(person, typed.otp ?? '', now);

    // The answer does not wait for this line: it would tell that the address is known. There is none for an unknown
    // address, because people type passwords into the wrong field.
    const wrong = (reason: 'password' | 'code'): null => {
      if (person)
        background.run(() => audit.write(base.db, { staff: person.id }, 'login.failed', undefined, { reason }));
      return null;
    };
    if (!person || !ok || person.disabled) return wrong('password');
    if (person.password_until !== null && person.password_until <= now) return wrong('password');
    if (person.otp_enc !== null && !fit) return wrong('code');
    const session = await base.db.tx((t) => this.open(t, person, fit));
    if (!session) return wrong('code');
    if (outdated) background.run(() => this.hashAgain(person, typed.password));
    return session;
  }

  private findFit(person: Row | undefined, typed: string, now: number): Fit | null {
    const who = person?.otp_enc ? person : this.nobody;
    const secret = this.p.base.vault.open(who.otp_enc!, otpContext(who.id));
    const step = checkOtp(secret, typed, now, who.otp_step);
    const recovery = this.recoveryHash(who.id, typed);
    if (who === this.nobody) return null;
    if (step !== null) return { step };
    return who.recovery.includes(recovery) ? { recovery } : null;
  }

  /** Keyed, because ten letters are few enough to try them all when somebody has a copy of the database. */
  private recoveryHash(id: string, code: string): string {
    return this.p.base.lookup.hash('recovery', `${id}\n${cleanCode(code)}`);
  }

  /**
   * Takes the code away and begins the session. Whatever was checked before has to be true here as well: a second
   * log-in with the same code, a new password or an unlinked app may have been quicker.
   */
  private async open(t: Tx, person: Row, fit: Fit | null): Promise<AdminSession | null> {
    const { base, audit } = this.p;
    const same = 'id = $1 AND NOT disabled AND password_hash = $2 AND otp_enc IS NOT DISTINCT FROM $3';
    const values = [person.id, person.password_hash, person.otp_enc];
    const take = (set: string, condition: string, value: number | string) =>
      t.query<Row>(`UPDATE staff SET ${set} WHERE ${same} AND ${condition} RETURNING ${COLUMNS}`, [...values, value]);
    const [row] =
      fit === null
        ? await t.query<Row>(`SELECT ${COLUMNS} FROM staff WHERE ${same} FOR UPDATE`, values)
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
    return { token, secret, expiresAt, ...this.about(row) };
  }

  /** The pepper or the cost has changed since this password was chosen. */
  private async hashAgain({ id, password_hash }: Row, password: string): Promise<void> {
    await this.p.base.db.query('UPDATE staff SET password_hash = $2 WHERE id = $1 AND password_hash = $3', [
      id,
      await this.p.passwords.hash(password),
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
    const [person] = await base.db.query<Pick<Row, 'id'>>('SELECT id FROM staff WHERE email_hash = $1', [hash]);
    if (person) await audit.write(base.db, { staff: person.id }, 'login.failed', undefined, { reason: 'locked' });
  }

  // ---------------------------------------------------------------- the own account

  async me({ staffId }: StaffSession): Promise<RouteReply<'GET /admin/api/me'>> {
    const [row] = await this.p.base.db.query<Row>(`SELECT ${COLUMNS} FROM staff WHERE id = $1`, [staffId]);
    if (!row) throw refuse('session');
    return this.about(row);
  }

  /** Both questions are always answered: the page takes a server that leaves one out for an old one. */
  private about(row: Row): Required<RouteReply<'GET /admin/api/me'>> {
    return {
      email: this.p.base.vault.open(row.email_enc, emailContext(row.id)),
      role: row.role,
      needsOtpSetup: row.otp_enc === null,
      needsPasswordChange: row.must_change,
    };
  }

  async logout({ id, staffId }: StaffSession): Promise<void> {
    const { base, audit } = this.p;
    await base.db.tx(async (t) => {
      const { count } = await t.query('DELETE FROM staff_sessions WHERE id = $1', [id]);
      if (count) await audit.write(t, { staff: staffId }, 'logout');
    });
  }

  /** Every call replaces the secret of the one before. The old app works until a code of the new one was right. */
  async newApp({ staffId, email }: StaffSession): Promise<{ secret: string; uri: string }> {
    const { db, vault } = this.p.base;
    const secret = newOtpSecret();
    await db.query('UPDATE staff SET otp_new_enc = $2 WHERE id = $1', [
      staffId,
      vault.seal(secret, newOtpContext(staffId)),
    ]);
    return { secret, uri: otpUri(secret, `${brand.game} Console`, email) };
  }

  /** The recovery codes leave the server only here. */
  async linkApp({ staffId }: StaffSession, typed: string): Promise<{ recoveryCodes: string[] }> {
    const { base, attempts, audit } = this.p;
    const { vault, clock } = base;
    const codes = Array.from({ length: RECOVERY_CODES }, () => newCode(10));
    const linked = await attempts.guess([[`staff:app:${staffId}`, LIMITS.newApp]], () =>
      base.db.tx(async (t) => {
        const [row] = await t.query<Row>(`SELECT ${COLUMNS} FROM staff WHERE id = $1 FOR UPDATE`, [staffId]);
        if (!row?.otp_new_enc) return null;
        const secret = vault.open(row.otp_new_enc, newOtpContext(staffId));
        const step = checkOtp(secret, typed, clock.now());
        if (step === null) return null;
        // the step is remembered, so that whoever has looked over the shoulder cannot log in with this code
        await t.query(
          'UPDATE staff SET otp_enc = $2, otp_new_enc = NULL, otp_step = $3, recovery = $4::TEXT[] WHERE id = $1',
          [
            staffId,
            vault.seal(secret, otpContext(staffId)),
            step,
            codes.map((code) => this.recoveryHash(staffId, code)),
          ],
        );
        await audit.write(t, { staff: staffId }, 'otp.linked');
        return true;
      }),
    );
    if (!linked) throw refuse('code');
    return { recoveryCodes: codes.map((code) => `${code.slice(0, 5)}-${code.slice(5)}`) };
  }

  /** Whoever else is signed in with the old password is out. */
  async changePassword({ id, staffId, email }: StaffSession, current: string, next: string): Promise<void> {
    const { base, attempts, passwords, audit } = this.p;
    const key = `staff:password:${staffId}`;
    const row = await attempts.guess([[key, LIMITS.password]], async () => {
      const [found] = await base.db.query<Row>(`SELECT ${COLUMNS} FROM staff WHERE id = $1`, [staffId]);
      const { ok } = await passwords.verify(current, found?.password_hash ?? null);
      return found && ok ? found : null;
    });
    const wrong = (): HttpError => refuse('credentials', 'The current password is not right');
    if (!row) throw wrong();
    await attempts.clear(key);
    const problem =
      row.must_change && next.normalize('NFKC') === current.normalize('NFKC')
        ? 'Choose another password than the one that you were given'
        : passwordProblem(next, email);
    if (problem) throw refuse('weakPassword', problem);
    const hash = await passwords.hash(next);
    await base.db.tx(async (t) => {
      const { count } = await t.query(
        'UPDATE staff SET password_hash = $2, must_change = FALSE, password_until = NULL WHERE id = $1 AND password_hash = $3',
        [staffId, hash, row.password_hash],
      );
      if (count === 0) throw wrong();
      await this.endSessions(t, staffId, id);
      await audit.write(t, { staff: staffId }, 'password.changed');
    });
  }

  private async endSessions(t: Tx, staffId: string, except?: string): Promise<void> {
    await t.query('DELETE FROM staff_sessions WHERE staff_id = $1 AND id IS DISTINCT FROM $2::UUID', [
      staffId,
      except ?? null,
    ]);
  }

  // ---------------------------------------------------------------- the team

  async list(): Promise<StaffMember[]> {
    const rows = await this.p.base.db.query<Row>(`SELECT ${COLUMNS} FROM staff ORDER BY created_at, id`);
    return rows.map((row) => this.member(row));
  }

  private member(row: Row): StaffMember {
    return {
      id: row.id,
      email: this.p.base.vault.open(row.email_enc, emailContext(row.id)),
      role: row.role,
      otp: row.otp_enc !== null,
      disabled: row.disabled,
      createdAt: row.created_at,
    };
  }

  async invite(by: StaffSession, person: Person): Promise<{ member: StaffMember; oneTimePassword: string }> {
    const { base, audit } = this.p;
    const oneTime = await this.newOneTime();
    const row = await base.db.tx(async (t) => {
      const added = await this.insert(t, person, oneTime);
      await audit.write(t, { staff: by.staffId }, 'staff.create', added.id, { role: added.role });
      return added;
    });
    return { member: this.member(row), oneTimePassword: oneTime.password };
  }

  /** For the command line: the first owner, or a way back in when nobody can log in any more. */
  async add(person: Person, by: string): Promise<{ oneTimePassword: string }> {
    const { base, audit } = this.p;
    const oneTime = await this.newOneTime();
    await base.db.tx(async (t) => {
      const owners = await this.lockOwners(t);
      const [known] = await t.query<Row>(`SELECT ${COLUMNS} FROM staff WHERE email_hash = $1 FOR UPDATE`, [
        base.lookup.hash('staff', normalEmail(person.email)),
      ]);
      if (known) {
        const change = { role: person.role, disabled: false, resetOtp: true, newPassword: true };
        needOwner(owners, known, change);
        await this.apply(t, known, change, oneTime);
        await audit.write(t, { name: by }, 'staff.change', known.id, change);
      } else {
        const added = await this.insert(t, person, oneTime);
        await audit.write(t, { name: by }, 'staff.create', added.id, { role: added.role });
      }
    });
    return { oneTimePassword: oneTime.password };
  }

  async change(
    by: StaffSession,
    id: string,
    change: Change,
  ): Promise<RouteReply<'PATCH /admin/api/staff/:id'>> {
    const { base, audit } = this.p;
    const oneTime = change.newPassword ? await this.newOneTime() : null;
    const row = await base.db.tx(async (t) => {
      // another owner may have taken this right away a moment ago
      const owners = await this.lockOwners(t);
      if (!owners.includes(by.staffId)) throw forbidden(`This needs the role "${'owner' satisfies AdminRole}"`);
      const [person] = await t.query<Row>(`SELECT ${COLUMNS} FROM staff WHERE id = $1 FOR UPDATE`, [id]);
      if (!person) throw refuse('notFound');
      needOwner(owners, person, change);
      if (id === by.staffId) throw forbidden('Another owner has to change your account');
      await this.apply(t, person, change, oneTime);
      await audit.write(t, { staff: by.staffId }, 'staff.change', id, change);
      const [changed] = await t.query<Row>(`SELECT ${COLUMNS} FROM staff WHERE id = $1`, [id]);
      return changed!;
    });
    return { ...this.member(row), ...(oneTime ? { oneTimePassword: oneTime.password } : {}) };
  }

  /**
   * Everybody who decides about the team, always locked first and in the same order. Two owners who change each other
   * at the same moment come one after the other, and the second one is not in this list any more.
   */
  private async lockOwners(t: Tx): Promise<string[]> {
    const rows = await t.query<Pick<Row, 'id'>>(
      "SELECT id FROM staff WHERE role = 'owner' AND NOT disabled ORDER BY id FOR UPDATE",
    );
    return rows.map((row) => row.id);
  }

  private async newOneTime(): Promise<OneTime> {
    const password = randomToken(12);
    return {
      password,
      hash: await this.p.passwords.hash(password),
      until: this.p.base.clock.now() + ONE_TIME_MS,
    };
  }

  private async insert(t: Tx, person: Person, { hash, until }: OneTime): Promise<Row> {
    const { clock, lookup, vault } = this.p.base;
    const email = normalEmail(person.email);
    const id = newId();
    const [row] = await t.query<Row>(
      `INSERT INTO staff (id, email_hash, email_enc, role, password_hash, password_until, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (email_hash) DO NOTHING RETURNING ${COLUMNS}`,
      [id, lookup.hash('staff', email), vault.seal(email, emailContext(id)), person.role, hash, until, clock.now()],
    );
    if (!row) throw refuse('emailTaken', 'This address already has an account');
    return row;
  }

  /** Whoever gets another role or another way in, or is switched off, is signed out everywhere in the same moment. */
  private async apply(t: Tx, person: Row, change: Change, oneTime: OneTime | null): Promise<void> {
    const { role = person.role, disabled = person.disabled, resetOtp = false } = change;
    await t.query('UPDATE staff SET role = $2, disabled = $3 WHERE id = $1', [person.id, role, disabled]);
    if (resetOtp)
      await t.query(
        "UPDATE staff SET otp_enc = NULL, otp_new_enc = NULL, otp_step = 0, recovery = '{}' WHERE id = $1",
        [person.id],
      );
    if (oneTime)
      await t.query('UPDATE staff SET password_hash = $2, must_change = TRUE, password_until = $3 WHERE id = $1', [
        person.id,
        oneTime.hash,
        oneTime.until,
      ]);
    if (role !== person.role || disabled || resetOtp || oneTime) await this.endSessions(t, person.id);
  }
}

/** Without an owner nobody could ever invite or help anybody again. `owners` are locked. */
function needOwner(owners: readonly string[], person: Row, change: Change): void {
  const { role = person.role, disabled = person.disabled } = change;
  const stays = role === 'owner' && !disabled;
  if (!stays && owners.every((id) => id === person.id)) throw refuse('conflict', 'The last owner has to stay');
}
