/** Accounts of grown-ups: registration, login, email address, password. Children only ever get in with a pairing code. */
import type { DevicePlatform, LoginRequest, MemberRole, PairRequest, RegisterRequest, SessionInfo } from '@game/core';
import { HOUR, isNickname, MINUTE } from '@game/core';
import type { Queryable, Tx } from '../db/index.ts';
import { HttpError, refuse } from '../http/errors.ts';
import type { Allowance, Attempts, Counted } from '../http/limits.ts';
import type { Background } from '../lib/background.ts';
import { cleanCode } from '../lib/codes.ts';
import { randomToken, tokenHash } from '../lib/crypto.ts';
import type { Passwords } from '../lib/passwords.ts';
import { passwordProblem } from '../lib/passwords.ts';
import { leaveMail, nameFor, resetPasswordMail, verifyEmailMail } from '../mail/index.ts';
import type { Base } from './base.ts';
import type { Devices } from './devices.ts';
import type { Families } from './families.ts';
import type { FamilyNews } from './family-news.ts';
import { UNCONFIRMED_DAYS } from './farewell.ts';
import { invitedMail, joinedMail, knownAddressMail, mayHear, readerOf } from './letters.ts';
import type { Notices } from './notices.ts';
import type { Outbox } from './outbox.ts';
import type { Players } from './players.ts';
import type { Sessions } from './sessions.ts';

/** Where a request without a session comes from. */
export interface Visitor {
  deviceId: string;
  platform: DevicePlatform;
  /** Shortened network address. */
  network: string;
}

const VERIFY_HOURS = 72;
const RESET_MINUTES = 60;
/** The page that asks for this link says it, too. */
export const LEAVE_HOURS = 24;

/** What a link in one of our letters is for. The page behind it has the same name. */
export type LinkPurpose = 'verify' | 'reset' | 'consent' | 'leave';
/** Of these only the newest one works. */
const ONE_AT_A_TIME: readonly LinkPurpose[] = ['reset', 'leave'];

/** Failed attempts that are allowed. Counted in the database for all processes. */
const LIMITS = {
  /** The same address from the same network, then the same address from anywhere. */
  login: { max: 8, windowS: 15 * 60 },
  loginAnywhere: { max: 50, windowS: 60 * 60 },
  password: { max: 6, windowS: 15 * 60 },
  pairDevice: { max: 5, windowS: 10 * 60 },
  pairNetwork: { max: 40, windowS: 10 * 60 },
  /** Whoever fails the age gate cannot simply try another year. */
  ageGate: { max: 2, windowS: 24 * 60 * 60 },
  mail: { max: 4, windowS: 60 * 60 },
  /**
   * Not for a new password of a confirmed address: a stranger could use it up, and the owner would wait until tomorrow.
   * A link to leave lives as long as this window, so there the last of the eight letters still works.
   */
  mailDay: { max: 8, windowS: 24 * 60 * 60 },
  /** Of these eight, letters to an unconfirmed address that anybody who knows it can cause. */
  mailDayAnybody: { max: 4, windowS: 24 * 60 * 60 },
  knownMail: { max: 1, windowS: 24 * 60 * 60 },
} as const;

/** Pairing codes and invitations are counted together, per phone and per network. */
const codeLimits = ({ deviceId, network }: Visitor): Counted[] => [
  [`pair:device:${deviceId}`, LIMITS.pairDevice],
  [`pair:network:${network}`, LIMITS.pairNetwork],
];

/** The key under which wrong guesses are counted of somebody who is signed in already. */
const ownPassword = (playerId: string): string => `password:${playerId}`;

/** The key under which the letters of one day are counted. */
const lettersToday = (kind: 'verify' | 'deletion' | 'anybody', playerId: string): string =>
  `mail:${kind}:day:${playerId}`;

/** The page behind the link says to somebody who was invited what the letter says. It asks the server nothing for it. */
const forInvited = (link: string): string => `${link}.invited`;

export const normalEmail = (typed: string): string => typed.normalize('NFKC').trim().toLowerCase();
const emailContext = (playerId: string): string => `email:${playerId}`;

export interface AccountsParts {
  base: Base;
  passwords: Passwords;
  attempts: Attempts;
  background: Background;
  devices: Devices;
  sessions: Sessions;
  players: Players;
  familyNews: FamilyNews;
  families: Families;
  outbox: Outbox;
  notices: Notices;
}

export class Accounts {
  private readonly p: AccountsParts;

  constructor(parts: AccountsParts) {
    this.p = parts;
  }

  // ---------------------------------------------------------------- getting in

  async register(
    request: RegisterRequest & { familyCode?: string | undefined },
    visitor: Visitor,
  ): Promise<SessionInfo> {
    const { base, background, devices, passwords } = this.p;
    const now = base.clock.now();
    await devices.checkWork(visitor.deviceId, request.work);
    await this.ageGate(request.birthYear, visitor.deviceId, now);
    if (!isNickname(request.nickname)) throw refuse('invalid', 'nickname: choose one of the offered names');
    const email = normalEmail(request.email);
    const problem = passwordProblem(request.password, email);
    if (problem) throw refuse('weakPassword', problem);
    // before anything is looked up, so that a known address does not answer faster
    const passwordHash = await passwords.hash(request.password);
    const code = request.familyCode === undefined ? null : cleanCode(request.familyCode);
    if (code !== null) await this.checkInvite(code, visitor);

    try {
      return await base.db.tx((t) => this.open(t, request, { email, passwordHash, code }, visitor));
    } catch (error) {
      if (error instanceof HttpError && error.code === 'emailTaken') background.run(() => this.tellOwner(email));
      throw error;
    }
  }

  /**
   * A new grown-up, in a new family or with the invitation `code` in an existing one. `confirmed` is only for accounts
   * that we make ourselves (cli/seed-demo.ts): everybody else gets a mail with a link.
   */
  async open(
    t: Tx,
    { nickname, avatar, locale }: Pick<RegisterRequest, 'nickname' | 'avatar' | 'locale'>,
    spec: { email: string; passwordHash: string; code: string | null; confirmed?: boolean },
    visitor: Visitor,
  ): Promise<SessionInfo> {
    const { base, devices, players, families, sessions } = this.p;
    const { email, passwordHash, code, confirmed = false } = spec;
    const now = base.clock.now();
    const familyId =
      code === null ? await families.create(t, nickname.split(' ').at(-1)!) : await this.takeInvite(t, code);
    const family = await families.lock(t, familyId);
    if (code !== null) await families.needRoom(t, familyId, 'adult');
    const row = await players.create(t, {
      familyId,
      role: 'adult',
      profile: { nickname, avatar, locale, ageBand: 'adult' },
    });
    const { count } = await t.query(
      `INSERT INTO accounts (player_id, email_hash, email_enc, password_hash, verified_at, terms_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $6) ON CONFLICT (email_hash) DO NOTHING`,
      [
        row.id,
        base.lookup.hash('email', email),
        base.vault.seal(email, emailContext(row.id)),
        passwordHash,
        confirmed ? now : null,
        now,
      ],
    );
    if (count === 0) throw refuse('emailTaken');
    if (code !== null) {
      families.mirrorMoney(row, family);
      await players.save(t, row);
      await this.tellOthers(t, familyId, { id: row.id, nickname });
      await this.p.notices.send(t, { topic: 'family', family: familyId });
      t.afterCommit(() => this.p.familyNews.look(familyId));
    }
    if (!confirmed) await this.sendVerification(t, { id: row.id, email, locale });
    await devices.remember(t, visitor.deviceId, visitor.platform);
    return sessions.create(t, { id: row.id, role: 'adult' }, visitor.deviceId);
  }

  /** The other grown-ups of the family read who has come in. An address that nobody has confirmed gets no other letter. */
  private async tellOthers(t: Tx, familyId: string, who: { id: string; nickname: string }): Promise<void> {
    const { base, outbox } = this.p;
    const others = await t.query<{ id: string }>(
      `SELECT p.id FROM players p JOIN accounts a ON a.player_id = p.id
       WHERE p.family_id = $1 AND p.id <> $2 AND a.verified_at IS NOT NULL AND ${mayHear('p')} ORDER BY p.id`,
      [familyId, who.id],
    );
    for (const { id } of others) {
      const reader = readerOf(await this.account(t, id));
      await outbox.add(t, joinedMail(reader, { name: nameFor(reader, who.nickname), at: base.clock.now() }));
    }
  }

  /** Most often it is the owner, who has forgotten about the account. At most one mail per day. */
  private async tellOwner(email: string): Promise<void> {
    const { base, outbox } = this.p;
    const hash = base.lookup.hash('email', email);
    if (!(await this.isAllowed(`mail:known:${hash}`, LIMITS.knownMail))) return;
    await base.db.tx(async (t) => {
      const row = await this.byAddress(t, hash);
      if (!row) return;
      const reader = readerOf(await this.account(t, row.player_id));
      await outbox.add(t, knownAddressMail(reader, { others: await this.othersOf(t, row.player_id, reader) }));
    });
  }

  /**
   * The address is confirmed for the first time. Whoever came in with an invitation reads whose family that is: a stranger
   * may have typed this address, and its owner has only chosen a new password since.
   */
  private async welcome(t: Tx, playerId: string): Promise<void> {
    const reader = readerOf(await this.account(t, playerId));
    const others = await this.othersOf(t, playerId, reader, true);
    if (others.length) await this.p.outbox.add(t, invitedMail(reader, { others }));
  }

  /** Whether this grown-up, who has not confirmed the address yet, would become part of a family that was there before. */
  private async isInvited(t: Tx, playerId: string): Promise<boolean> {
    return (await this.othersOf(t, playerId, { locale: '' }, true)).length > 0;
  }

  /**
   * The names of the other grown-ups in the family, in the words of this reader. `confirmed`: only those who have confirmed
   * their address. Nobody can invite without it, so for a new member these are the ones who were there before.
   */
  private async othersOf(t: Tx, playerId: string, reader: { locale: string }, confirmed = false): Promise<string[]> {
    const rows = await t.query<{ nickname: string }>(
      `SELECT o.nickname FROM players me JOIN players o ON o.family_id = me.family_id AND o.id <> me.id
       JOIN accounts a ON a.player_id = o.id WHERE me.id = $1 AND (a.verified_at IS NOT NULL OR NOT $2) ORDER BY o.id`,
      [playerId, confirmed],
    );
    return rows.map(({ nickname }) => nameFor(reader, nickname));
  }

  /** The account with this address. It stays until the end of the transaction: farewell.ts waits so long. */
  private async byAddress(t: Tx, hash: string): Promise<{ player_id: string } | undefined> {
    const [row] = await t.query<{ player_id: string }>(
      'SELECT player_id FROM accounts WHERE email_hash = $1 FOR KEY SHARE',
      [hash],
    );
    return row;
  }

  /** Only "grown-up or not" is used; the year is never stored or logged. */
  private async ageGate(birthYear: number, deviceId: string, now: number): Promise<void> {
    const key = `age:${this.p.base.lookup.hash('age', deviceId)}`;
    const age = new Date(now).getUTCFullYear() - birthYear;
    const adult = await this.p.attempts
      // with only the year known, somebody counts as 18 when the birthday of this year does not matter any more
      .guess([[key, LIMITS.ageGate]], async () => (age > 18 && age < 120) || null)
      .catch((error: unknown) => {
        if (error instanceof HttpError && error.code === 'slowDown') return null;
        throw error;
      });
    if (!adult) throw refuse('notAdult');
  }

  private async checkInvite(code: string, visitor: Visitor): Promise<void> {
    const { base, attempts } = this.p;
    const found = await attempts.guess(codeLimits(visitor), async () => {
      const [row] = await base.db.query(
        "SELECT 1 FROM pair_codes WHERE code_hash = $1 AND kind = 'adult' AND expires_at > $2",
        [base.lookup.hash('pair', code), base.clock.now()],
      );
      return row ?? null;
    });
    if (!found) throw refuse('code');
  }

  private async takeInvite(t: Tx, code: string): Promise<string> {
    const row = await this.useCode(t, 'adult', code);
    if (!row) throw refuse('code');
    return row.family_id;
  }

  /** Each code works once. The family comes first: whoever pauses it holds it while the codes are deleted. */
  private async useCode(
    t: Tx,
    kind: 'kid' | 'adult',
    code: string,
  ): Promise<{ player_id: string | null; family_id: string } | undefined> {
    const { base, families } = this.p;
    const which = [base.lookup.hash('pair', code), kind, base.clock.now()];
    const valid = 'code_hash = $1 AND kind = $2 AND expires_at > $3';
    const [there] = await t.query<{ family_id: string }>(`SELECT family_id FROM pair_codes WHERE ${valid}`, which);
    if (!there) return undefined;
    await families.hold(t, there.family_id);
    const [used] = await t.query<{ player_id: string | null; family_id: string }>(
      `DELETE FROM pair_codes WHERE ${valid} RETURNING player_id, family_id`,
      which,
    );
    return used;
  }

  /** The answer and its duration are the same for an unknown address and a wrong password. */
  async login(request: LoginRequest, visitor: Visitor): Promise<SessionInfo> {
    const { base, attempts, devices, passwords, sessions } = this.p;
    await devices.checkWork(visitor.deviceId, request.work);
    const hash = this.addressHash(request.email);
    const here = `login:${hash}:${visitor.network}`;
    const limits: Counted[] = [
      [here, LIMITS.login],
      [`login:${hash}`, LIMITS.loginAnywhere],
    ];
    const account = await attempts.guess(limits, async () => {
      const [row] = await base.db.query<{ player_id: string; password_hash: string }>(
        'SELECT player_id, password_hash FROM accounts WHERE email_hash = $1',
        [hash],
      );
      const { ok, outdated } = await passwords.verify(request.password, row?.password_hash ?? null);
      return row && ok ? { id: row.player_id, outdated, checked: row.password_hash } : null;
    });
    if (!account) throw refuse('credentials');
    await attempts.clear(here);
    const fresh = account.outdated ? await passwords.hash(request.password) : account.checked;
    return base.db.tx(async (t) => {
      await this.p.families.holdOf(t, account.id);
      // the 14 days of farewell.ts may be over in this very second, somebody may have chosen a new password, or the support
      // team has forgotten this one (pauses.ts). Without a look here the old password would open the door once more
      const { count } = await t.query(
        'UPDATE accounts SET password_hash = $3 WHERE player_id = $1 AND password_hash = $2',
        [account.id, account.checked, fresh],
      );
      if (count === 0) throw refuse('credentials');
      await devices.remember(t, visitor.deviceId, visitor.platform);
      return sessions.create(t, { id: account.id, role: 'adult' }, visitor.deviceId);
    });
  }

  /** A child's phone. The code works once, for ten minutes, and guessing is limited per phone and network. */
  async pair(request: PairRequest, visitor: Visitor): Promise<SessionInfo> {
    const { base, attempts, devices, sessions, notices } = this.p;
    const session = await attempts.guess(codeLimits(visitor), () =>
      base.db.tx(async (t) => {
        const row = await this.useCode(t, 'kid', cleanCode(request.code));
        if (!row?.player_id) return null;
        await devices.remember(t, visitor.deviceId, visitor.platform);
        await notices.send(t, { topic: 'family', family: row.family_id });
        return sessions.create(t, { id: row.player_id, role: 'kid' satisfies MemberRole }, visitor.deviceId);
      }),
    );
    if (!session) throw refuse('code');
    return session;
  }

  // ---------------------------------------------------------------- email address

  /** The letter says after how many days an address is forgotten, so these days begin with every letter. */
  private async sendVerification(t: Tx, who: { id: string; email: string; locale: string }): Promise<void> {
    const { base, outbox } = this.p;
    const { emailVerification, operator } = base.config;
    const { count } = await t.query(
      'UPDATE accounts SET verify_sent_at = $2 WHERE player_id = $1 AND verified_at IS NULL',
      [who.id, base.clock.now()],
    );
    // confirmed in this second, or forgotten: there is nothing left to ask
    if (count === 0) return;
    const invited = await this.isInvited(t, who.id);
    const link = await this.link(t, 'verify', who.id, VERIFY_HOURS * HOUR);
    const facts = {
      link: invited ? forInvited(link) : link,
      invited,
      hours: VERIFY_HOURS,
      ...(emailVerification === 'required' ? { forgetAfterDays: UNCONFIRMED_DAYS } : {}),
      ...(operator ? { operator } : {}),
    };
    await outbox.add(t, verifyEmailMail({ to: who.email, locale: who.locale }, facts));
  }

  /**
   * A new link for a letter to this grown-up. The token stands behind the #, so it never reaches a log or the address of
   * another site. `about`: the child that a link of the kind 'consent' speaks of.
   */
  async link(t: Tx, purpose: LinkPurpose, playerId: string, lifetime: number, about?: string): Promise<string> {
    const token = randomToken();
    if (ONE_AT_A_TIME.includes(purpose)) {
      // somebody asks for two letters in the same moment: the second one waits, and then ends the link of the first
      await t.query('SELECT 1 FROM accounts WHERE player_id = $1 FOR NO KEY UPDATE', [playerId]);
      await this.endLinks(t, purpose, playerId);
    }
    await t.query(
      'INSERT INTO email_tokens (token_hash, purpose, player_id, about, expires_at) VALUES ($1, $2, $3, $4, $5)',
      [tokenHash(token), purpose, playerId, about ?? null, this.p.base.clock.now() + lifetime],
    );
    return `${this.p.base.config.publicUrl}/link/${purpose}#${token}`;
  }

  /** Links of this kind that wait in the mailbox of this grown-up do nothing any more. */
  async endLinks(t: Tx, purpose: LinkPurpose, playerId: string): Promise<void> {
    await t.query('DELETE FROM email_tokens WHERE player_id = $1 AND purpose = $2', [playerId, purpose]);
  }

  /**
   * Who got the letter with this link. Whoever can read the mails to an address owns the account, so this is all the
   * proof that there is. Looking does not use the link up: some mail programs open every link before the reader does.
   * A link that speaks of a child is closed to somebody who could not decide about it in the app either.
   */
  async holderOf(
    db: Queryable,
    purpose: LinkPurpose,
    token: string,
  ): Promise<{ playerId: string; familyId: string; about: string | null }> {
    const [row] = await db.query<{ player_id: string; family_id: string; about: string | null }>(
      `SELECT e.player_id, p.family_id, e.about FROM email_tokens e JOIN players p ON p.id = e.player_id
       WHERE e.token_hash = $1 AND e.purpose = $2 AND e.expires_at > $3`,
      [tokenHash(token), purpose, this.p.base.clock.now()],
    );
    if (!row) throw refuse('token');
    const holder = { playerId: row.player_id, familyId: row.family_id, about: row.about };
    if (purpose === 'consent') await this.p.families.needSay(db, holder);
    return holder;
  }

  async resendVerification(playerId: string): Promise<void> {
    await this.mayWrite('verify', playerId);
    await this.p.base.db.tx((t) => this.askAgain(t, playerId));
  }

  /** A new letter to an address that nobody has confirmed. */
  private async askAgain(t: Tx, playerId: string): Promise<void> {
    const { verified, email, locale } = await this.account(t, playerId);
    if (!verified) await this.sendVerification(t, { id: playerId, email, locale });
  }

  /** The same for somebody who did not ask for a letter: none as long as the link of the last one still works. */
  async renewLink(t: Tx, playerId: string): Promise<void> {
    const [link] = await t.query(
      "SELECT 1 FROM email_tokens WHERE player_id = $1 AND purpose = 'verify' AND expires_at > $2",
      [playerId, this.p.base.clock.now()],
    );
    if (!link) await this.askAgain(t, playerId);
  }

  /** The link works until it is too old: some mail programs open every link before the reader does. */
  async verifyEmail(token: string): Promise<void> {
    const { db, clock } = this.p.base;
    await db.tx(async (t) => {
      const [row] = await t.query<{ player_id: string; verified_at: number | null }>(
        `SELECT a.player_id, a.verified_at FROM email_tokens e JOIN accounts a ON a.player_id = e.player_id
         WHERE e.token_hash = $1 AND e.purpose = 'verify' AND e.expires_at > $2 FOR NO KEY UPDATE OF a`,
        [tokenHash(token), clock.now()],
      );
      if (!row) throw refuse('token');
      if (row.verified_at !== null) return;
      await t.query('UPDATE accounts SET verified_at = $2, verify_sent_at = NULL WHERE player_id = $1', [
        row.player_id,
        clock.now(),
      ]);
      await this.welcome(t, row.player_id);
    });
  }

  // ---------------------------------------------------------------- letters that somebody asks for without logging in

  /** A link for a new password. Returns at once, whether anybody has this address or not. */
  async forgot(typed: string): Promise<void> {
    const hash = this.addressHash(typed);
    await this.p.attempts.take(`mail:reset:${hash}`, LIMITS.mail);
    this.writeTo(hash, 'reset');
  }

  /** The same for somebody who wants to delete the account and has no phone with the game any more. */
  async askToLeave(typed: string): Promise<void> {
    const hash = this.addressHash(typed);
    await this.p.attempts.take(`mail:leave:${hash}`, LIMITS.mail);
    await this.p.attempts.take(`mail:leave:day:${hash}`, LIMITS.mailDay);
    this.writeTo(hash, 'leave');
  }

  /** Works behind the answer, so nobody learns from the answer or its duration who has an account. */
  private writeTo(hash: string, purpose: 'reset' | 'leave'): void {
    const { base, background, outbox } = this.p;
    background.run(async () => {
      if (await this.isEnough(hash)) return;
      await base.db.tx(async (t) => {
        const row = await this.byAddress(t, hash);
        if (!row) return;
        const { email: to, locale, verified } = await this.account(t, row.player_id);
        const who = { to, locale };
        if (purpose === 'leave') {
          const link = await this.link(t, purpose, row.player_id, LEAVE_HOURS * HOUR);
          return outbox.add(t, leaveMail(who, { link, hours: LEAVE_HOURS }));
        }
        const link = await this.link(t, purpose, row.player_id, RESET_MINUTES * MINUTE);
        // a new password confirms the address, too
        const invited = !verified && (await this.isInvited(t, row.player_id));
        const facts = { link: invited ? forInvited(link) : link, minutes: RESET_MINUTES, invited };
        await outbox.add(t, resetPasswordMail(who, facts));
      });
    });
  }

  private addressHash(typed: string): string {
    return this.p.base.lookup.hash('email', normalEmail(typed));
  }

  // ---------------------------------------------------------------- password

  /** Everybody who was logged in with the old password is out. Whoever can read the mail owns the address. */
  async reset(token: string, password: string): Promise<void> {
    const { attempts, base, passwords, sessions } = this.p;
    const now = base.clock.now();
    const [row] = await base.db.query<{ player_id: string; email_enc: string }>(
      `SELECT a.player_id, a.email_enc FROM email_tokens e JOIN accounts a ON a.player_id = e.player_id
       WHERE e.token_hash = $1 AND e.purpose = 'reset' AND e.expires_at > $2`,
      [tokenHash(token), now],
    );
    if (!row) throw refuse('token');
    const email = base.vault.open(row.email_enc, emailContext(row.player_id));
    const problem = passwordProblem(password, email);
    if (problem) throw refuse('weakPassword', problem);
    const passwordHash = await passwords.hash(password);
    // most people have tried a few old ones before they ask for this letter: the new one does not wait for those
    await attempts.clear(ownPassword(row.player_id));
    await attempts.clearEverywhere(`login:${this.addressHash(email)}`);
    await base.db.tx(async (t) => {
      // the account before its links, like in link(): otherwise the two wait for each other
      const [before] = await t.query<{ verified_at: number | null }>(
        'SELECT verified_at FROM accounts WHERE player_id = $1 FOR NO KEY UPDATE',
        [row.player_id],
      );
      await t.query(
        'UPDATE accounts SET password_hash = $2, verified_at = COALESCE(verified_at, $3), verify_sent_at = NULL WHERE player_id = $1',
        [row.player_id, passwordHash, now],
      );
      const { count } = await t.query('DELETE FROM email_tokens WHERE token_hash = $1', [tokenHash(token)]);
      if (count === 0) throw refuse('token');
      await this.endLinks(t, 'reset', row.player_id);
      await sessions.revokeAll(t, row.player_id);
      if (before?.verified_at === null) await this.welcome(t, row.player_id);
    });
  }

  /** Asked again before something that cannot be undone. */
  async needPassword(playerId: string, password: string): Promise<void> {
    const { base, attempts, passwords } = this.p;
    const key = ownPassword(playerId);
    const right = await attempts.guess([[key, LIMITS.password]], async () => {
      const [row] = await base.db.query<{ password_hash: string }>(
        'SELECT password_hash FROM accounts WHERE player_id = $1',
        [playerId],
      );
      const { ok } = await passwords.verify(password, row?.password_hash ?? null);
      return ok || null;
    });
    if (!right) throw refuse('credentials');
    await attempts.clear(key);
  }

  /** Asked before a letter that an account can cause again and again. Its address may belong to a stranger. */
  async mayWrite(kind: 'verify' | 'deletion', playerId: string): Promise<void> {
    await this.p.attempts.take(`mail:${kind}:${playerId}`, LIMITS.mail);
    await this.p.attempts.take(lettersToday(kind, playerId), LIMITS.mailDay);
  }

  /**
   * As long as nobody has confirmed an address, it may be a stranger's, who was promised that we do not write again. So a
   * link for a new password or for leaving comes out of the same eight a day as the link that confirms. At most four of
   * them, because anybody can ask for these letters: the others stay for the grown-up who is logged in. Without a new
   * link to confirm the address we would forget the whole account after two weeks.
   */
  private async isEnough(hash: string): Promise<boolean> {
    const [row] = await this.p.base.db.query<{ player_id: string }>(
      'SELECT player_id FROM accounts WHERE email_hash = $1 AND verified_at IS NULL',
      [hash],
    );
    if (!row) return false;
    const isAllowed =
      (await this.isAllowed(lettersToday('anybody', row.player_id), LIMITS.mailDayAnybody)) &&
      (await this.isAllowed(lettersToday('verify', row.player_id), LIMITS.mailDay));
    return !isAllowed;
  }

  /** For a letter that is simply left out: nobody hears of it. */
  private isAllowed(key: string, allowance: Allowance): Promise<boolean> {
    return this.p.attempts.take(key, allowance).then(
      () => true,
      (error: unknown) => {
        if (error instanceof HttpError && error.code === 'slowDown') return false;
        throw error;
      },
    );
  }

  /** The decrypted address. Only for mails, the export and the owner. */
  async account(
    db: Pick<Tx, 'query'>,
    playerId: string,
  ): Promise<{
    email: string;
    locale: string;
    /** Minutes to add to UTC where the phone was last. */
    tz: number;
    verified: boolean;
    deleteAfter: number | null;
    createdAt: number;
  }> {
    const [row] = await db.query<{
      email_enc: string;
      locale: string;
      tz: number;
      verified_at: number | null;
      delete_after: number | null;
      created_at: number;
    }>(
      `SELECT a.email_enc, p.state -> 'profile' ->> 'locale' AS locale, (p.guard ->> 'tz')::INTEGER AS tz,
              a.verified_at, a.delete_after, a.created_at
       FROM accounts a JOIN players p ON p.id = a.player_id WHERE a.player_id = $1`,
      [playerId],
    );
    if (!row) throw refuse('notFound');
    return {
      email: this.p.base.vault.open(row.email_enc, emailContext(playerId)),
      locale: row.locale,
      tz: row.tz,
      verified: row.verified_at !== null,
      deleteAfter: row.delete_after,
      createdAt: row.created_at,
    };
  }
}
