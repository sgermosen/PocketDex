/**
 * The people behind the operations console: their own account, and the team that the owners look after. Whatever
 * somebody changes here is written into the audit log by the same transaction. How they get in is in staff-door.ts.
 */
import type { AdminLoginRequest, AdminRole, AdminSession, RouteBody, RouteReply, StaffMember } from '@game/core';
import { DAY } from '@game/core';
import brand from '../../../../brand.json' with { type: 'json' };
import type { Tx } from '../db/index.ts';
import type { HttpError } from '../http/errors.ts';
import { refuse } from '../http/errors.ts';
import type { Guard } from '../http/route.ts';
import { checkOtp, cleanCode, newCode, newOtpSecret, otpUri } from '../lib/codes.ts';
import { newId } from '../lib/ids.ts';
import { Passwords, passwordProblem } from '../lib/passwords.ts';
import { normalEmail } from './accounts.ts';
import type { StaffParts, StaffSession } from './staff-door.ts';
import { forbidden, passwordOf, recoveryHash, StaffDoor } from './staff-door.ts';
import type { StaffRow } from './staff-table.ts';
import { aboutMe, addressOf, newOtpContext, otpContext, STAFF_COLUMNS, sealAddress } from './staff-table.ts';

/** Wrong guesses that are allowed to somebody who is signed in. */
const LIMITS = {
  password: { max: 6, windowS: 15 * 60 },
  newApp: { max: 10, windowS: 15 * 60 },
} as const;
/** How long a one-time password waits for the person. */
const ONE_TIME_MS = 7 * DAY;
/** More possibilities than 96 random bits have. */
const ONE_TIME_LETTERS = 20;
const RECOVERY_CODES = 10;

/** 'XXXXX-XXXXX', so that nobody gets lost while reading it to somebody else. */
const inFives = (code: string): string => code.replace(/.{5}(?=.)/g, '$&-');
const wrongPassword = (): HttpError => refuse('credentials', 'The current password is not right');

type Person = { email: string; role: AdminRole };
type Change = RouteBody<'PATCH /admin/api/staff/:id'>;
type NewApp = RouteBody<'POST /admin/api/otp/confirm'>;
interface OneTime {
  password: string;
  hash: string;
  until: number;
}

export class Staff {
  private readonly p: StaffParts;
  private readonly door: StaffDoor;
  /** `access: services.staff.guard` stands in front of every route of the console. ADMIN_ACCESS says who may pass. */
  readonly guard: Guard<StaffSession>;
  /**
   * A queue of its own with one place. The log-in of the console asks for no work challenge, so in the queue of the
   * families a crowd of strangers in front of this door would keep all of them out.
   */
  readonly passwords: Passwords;

  constructor(parts: Omit<StaffParts, 'passwords'>) {
    const { keys, scrypt } = parts.base.config;
    this.passwords = new Passwords(keys.peppers, scrypt, 1);
    this.p = { ...parts, passwords: this.passwords };
    this.door = new StaffDoor(this.p);
    this.guard = this.door.guard;
  }

  login(typed: AdminLoginRequest, network: string): Promise<AdminSession> {
    return this.door.login(typed, network);
  }

  // ---------------------------------------------------------------- the own account

  async me({ staffId }: StaffSession): Promise<RouteReply<'GET /admin/api/me'>> {
    const { db, vault } = this.p.base;
    const [row] = await db.query<StaffRow>(`SELECT ${STAFF_COLUMNS} FROM staff WHERE id = $1`, [staffId]);
    if (!row) throw refuse('session');
    return aboutMe(vault, row);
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

  /**
   * The recovery codes leave the server only here. Whoever else is signed in is out: a session that began while no app
   * was linked has never shown a code, and would now be a whole one.
   */
  async linkApp(who: StaffSession, { otp, password }: NewApp): Promise<{ recoveryCodes: string[] }> {
    const { base, attempts, audit } = this.p;
    const { vault, clock, lookup } = base;
    const { id, staffId } = who;
    const known = password === undefined ? null : await this.checkPassword(staffId, password);
    const codes = Array.from({ length: RECOVERY_CODES }, () => newCode(10));
    const linked = await attempts.guess([[`staff:app:${staffId}`, LIMITS.newApp]], () =>
      base.db.tx(async (t) => {
        const [row] = await t.query<StaffRow>(`SELECT ${STAFF_COLUMNS} FROM staff WHERE id = $1 FOR NO KEY UPDATE`, [
          staffId,
        ]);
        await this.stillIn(t, who);
        // otherwise a stolen session could take the place of the app, and lock out the person it belongs to
        if (row?.otp_enc && row.password_hash !== known?.password_hash) throw wrongPassword();
        if (!row?.otp_new_enc) return null;
        const secret = vault.open(row.otp_new_enc, newOtpContext(staffId));
        const step = checkOtp(secret, otp, clock.now());
        if (step === null) return null;
        // with the step, so that nobody who has looked over the shoulder can log in with this code
        await t.query(
          'UPDATE staff SET otp_enc = $2, otp_new_enc = NULL, otp_step = $3, recovery = $4::TEXT[] WHERE id = $1',
          [
            staffId,
            vault.seal(secret, otpContext(staffId)),
            step,
            codes.map((code) => recoveryHash(lookup, staffId, code)),
          ],
        );
        await this.endSessions(t, staffId, id);
        await audit.write(t, { staff: staffId }, 'otp.linked');
        return true;
      }),
    );
    if (!linked) throw refuse('code');
    return { recoveryCodes: codes.map(inFives) };
  }

  /** Whoever else is signed in with the old password is out. */
  async changePassword(who: StaffSession, current: string, next: string): Promise<void> {
    const { base, passwords, audit } = this.p;
    const { id, staffId, email } = who;
    const row = await this.checkPassword(staffId, current);
    const problem =
      row.must_change && cleanCode(next) === cleanCode(current)
        ? 'Choose another password than the one that you were given'
        : passwordProblem(next, email);
    if (problem) throw refuse('weakPassword', problem);
    const hash = await passwords.hash(next);
    await base.db.tx(async (t) => {
      const { count } = await t.query(
        `UPDATE staff SET password_hash = $2, must_change = FALSE, password_until = NULL
         WHERE id = $1 AND password_hash = $3`,
        [staffId, hash, row.password_hash],
      );
      // an owner has given out a new one while this one was checked
      if (count === 0) throw wrongPassword();
      await this.stillIn(t, who);
      await this.endSessions(t, staffId, id);
      await audit.write(t, { staff: staffId }, 'password.changed');
    });
  }

  /** The person whose password this is. Wrong guesses count together, whatever the password was asked for. */
  private async checkPassword(staffId: string, typed: string): Promise<StaffRow> {
    const { base, attempts, passwords } = this.p;
    const key = `staff:password:${staffId}`;
    const row = await attempts.guess([[key, LIMITS.password]], async () => {
      const [found] = await base.db.query<StaffRow>(`SELECT ${STAFF_COLUMNS} FROM staff WHERE id = $1`, [staffId]);
      const { ok } = await passwords.verify(passwordOf(found, typed), found?.password_hash ?? null);
      return found && ok ? found : null;
    });
    if (!row) throw wrongPassword();
    await attempts.clear(key);
    return row;
  }

  /**
   * An owner who ends all sessions of somebody also ends what is under way. Ask after the lock of the person, and not in
   * the statement that has waited for it: that one still sees the sessions of before.
   */
  private async stillIn(t: Tx, { id }: StaffSession): Promise<void> {
    const [session] = await t.query('SELECT 1 FROM staff_sessions WHERE id = $1', [id]);
    if (!session) throw refuse('session');
  }

  private async endSessions(t: Tx, staffId: string, except?: string): Promise<void> {
    await t.query('DELETE FROM staff_sessions WHERE staff_id = $1 AND id IS DISTINCT FROM $2::UUID', [
      staffId,
      except ?? null,
    ]);
  }

  // ---------------------------------------------------------------- the team

  /** Oldest first, also who is switched off. */
  async list(): Promise<StaffMember[]> {
    const rows = await this.p.base.db.query<StaffRow>(`SELECT ${STAFF_COLUMNS} FROM staff ORDER BY created_at, id`);
    return rows.map((row) => this.member(row));
  }

  private member(row: StaffRow): StaffMember {
    return {
      id: row.id,
      email: addressOf(this.p.base.vault, row),
      role: row.role,
      otp: row.otp_enc !== null,
      disabled: row.disabled,
      createdAt: row.created_at,
    };
  }

  async invite(by: StaffSession, person: Person): Promise<{ member: StaffMember; oneTimePassword: string }> {
    const oneTime = await this.newOneTime();
    const row = await this.p.base.db.tx(async (t) => {
      await this.lockTeam(t, by);
      const added = await this.insert(t, person, oneTime);
      await this.p.audit.write(t, { staff: by.staffId }, 'staff.create', added.id, { role: added.role });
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
      const [known] = await t.query<StaffRow>(
        `SELECT ${STAFF_COLUMNS} FROM staff WHERE email_hash = $1 FOR NO KEY UPDATE`,
        [base.lookup.hash('staff', normalEmail(person.email))],
      );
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

  async change(by: StaffSession, id: string, change: Change): Promise<RouteReply<'PATCH /admin/api/staff/:id'>> {
    const oneTime = change.newPassword ? await this.newOneTime() : null;
    const row = await this.p.base.db.tx(async (t) => {
      const owners = await this.lockTeam(t, by);
      const [person] = await t.query<StaffRow>(`SELECT ${STAFF_COLUMNS} FROM staff WHERE id = $1 FOR NO KEY UPDATE`, [
        id,
      ]);
      if (!person) throw refuse('notFound');
      needOwner(owners, person, change);
      // not the typed id, which may be the same one in capital letters
      if (person.id === by.staffId) throw forbidden('Another owner has to change your account');
      await this.apply(t, person, change, oneTime);
      await this.p.audit.write(t, { staff: by.staffId }, 'staff.change', person.id, change);
      const [changed] = await t.query<StaffRow>(`SELECT ${STAFF_COLUMNS} FROM staff WHERE id = $1`, [person.id]);
      return changed!;
    });
    return { ...this.member(row), ...(oneTime ? { oneTimePassword: oneTime.password } : {}) };
  }

  /**
   * Everybody who decides about the team, always locked first and in the same order. Of two owners who change each
   * other at the same moment one waits here, and is not in this list any more when it is their turn.
   */
  private async lockOwners(t: Tx): Promise<string[]> {
    const rows = await t.query<Pick<StaffRow, 'id'>>(
      "SELECT id FROM staff WHERE role = 'owner' AND NOT disabled ORDER BY id FOR NO KEY UPDATE",
    );
    return rows.map((row) => row.id);
  }

  /** For whoever is signed in: another owner may have taken the right or the session away since the guard looked. */
  private async lockTeam(t: Tx, by: StaffSession): Promise<string[]> {
    const owners = await this.lockOwners(t);
    if (!owners.includes(by.staffId)) throw forbidden('Only an owner can change the team');
    await this.stillIn(t, by);
    return owners;
  }

  private async newOneTime(): Promise<OneTime> {
    const code = newCode(ONE_TIME_LETTERS);
    const hash = await this.p.passwords.hash(code);
    return { password: inFives(code), hash, until: this.p.base.clock.now() + ONE_TIME_MS };
  }

  private async insert(t: Tx, person: Person, { hash, until }: OneTime): Promise<StaffRow> {
    const { clock, lookup, vault } = this.p.base;
    const email = normalEmail(person.email);
    const id = newId();
    const [row] = await t.query<StaffRow>(
      `INSERT INTO staff (id, email_hash, email_enc, role, password_hash, password_until, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (email_hash) DO NOTHING RETURNING ${STAFF_COLUMNS}`,
      [id, lookup.hash('staff', email), sealAddress(vault, id, email), person.role, hash, until, clock.now()],
    );
    if (!row) throw refuse('emailTaken', 'This address already has an account');
    return row;
  }

  /** Whoever gets another role or another way in, or is switched off, is signed out everywhere in the same moment. */
  private async apply(t: Tx, person: StaffRow, change: Change, oneTime: OneTime | null): Promise<void> {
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

/** Without an owner nobody could invite or help anybody any more. `owners` are locked. */
function needOwner(owners: readonly string[], person: StaffRow, change: Change): void {
  const { role = person.role, disabled = person.disabled } = change;
  const leaves = owners.includes(person.id) && (role !== 'owner' || disabled);
  if (leaves && owners.length === 1) throw refuse('conflict', 'The last owner has to stay');
}
