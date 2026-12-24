/** Password hashing: HMAC with a pepper from the environment, then scrypt with a salt of its own. */
import type { ScryptOptions } from 'node:crypto';
import { randomBytes, scrypt } from 'node:crypto';
import type { KeyRing } from './crypto.ts';
import { hmac, safeEqual } from './crypto.ts';

export interface ScryptCost {
  logN: number;
  r: number;
  p: number;
}

const HASH_BYTES = 32;

/** Thrown when so many people log in at once that hashing would eat all memory. */
export class PasswordsBusy extends Error {}

export class Passwords {
  private readonly peppers: KeyRing;
  private readonly cost: ScryptCost;
  private readonly slots: number;
  private running = 0;
  private readonly waiting: Array<() => void> = [];

  /** Every running hash needs 128 x N x r bytes (32 MB) and one of the four threads that also read files. */
  constructor(peppers: KeyRing, cost: ScryptCost, slots = 2) {
    this.peppers = peppers;
    this.cost = cost;
    this.slots = slots;
  }

  /** "scrypt$logN$r$p$pepperId$salt$hash" */
  async hash(password: string): Promise<string> {
    const salt = randomBytes(16);
    const { logN, r, p } = this.cost;
    const { id, key } = this.peppers.newest;
    const hash = await this.derive(password, key, salt, this.cost);
    return ['scrypt', logN, r, p, id, salt.toString('base64url'), hash.toString('base64url')].join('$');
  }

  /**
   * Pass null when there is no such account: the same work is done and the answer is no.
   * outdated: hash the password again, because the cost or the pepper has changed.
   */
  async verify(password: string, stored: string | null): Promise<{ ok: boolean; outdated: boolean }> {
    const parts = stored?.split('$');
    if (parts?.length !== 7 || parts[0] !== 'scrypt') {
      await this.derive(password, this.peppers.newest.key, randomBytes(16), this.cost);
      return { ok: false, outdated: false };
    }
    const [, logN, r, p, pepperId, salt, hash] = parts as [string, string, string, string, string, string, string];
    const cost = { logN: Number(logN), r: Number(r), p: Number(p) };
    const pepper = this.peppers.all.find((k) => k.id === pepperId)?.key;
    const actual = await this.derive(password, pepper ?? this.peppers.newest.key, Buffer.from(salt, 'base64url'), cost);
    const ok = !!pepper && safeEqual(actual, Buffer.from(hash, 'base64url'));
    const outdated =
      pepperId !== this.peppers.newest.id ||
      cost.logN !== this.cost.logN ||
      cost.r !== this.cost.r ||
      cost.p !== this.cost.p;
    return { ok, outdated: ok && outdated };
  }

  private async derive(password: string, pepper: Buffer, salt: Buffer, cost: ScryptCost): Promise<Buffer> {
    await this.enter();
    try {
      const N = 2 ** cost.logN;
      const options: ScryptOptions = { N, r: cost.r, p: cost.p, maxmem: 256 * N * cost.r };
      return await new Promise<Buffer>((resolve, reject) => {
        scrypt(hmac(pepper, password.normalize('NFKC')), salt, HASH_BYTES, options, (e, key) =>
          e ? reject(e) : resolve(key),
        );
      });
    } finally {
      this.leave();
    }
  }

  private async enter(): Promise<void> {
    if (this.running < this.slots) {
      this.running++;
      return;
    }
    if (this.waiting.length >= 100) throw new PasswordsBusy('Too many logins at once');
    // the slot is handed over by leave(), so running does not change
    await new Promise<void>((resolve) => this.waiting.push(resolve));
  }

  private leave(): void {
    const next = this.waiting.shift();
    if (next) next();
    else this.running--;
  }
}

/** The passwords that everybody tries first, as far as they are long enough for us. */
const COMMON = new Set([
  '1234567890',
  '0123456789',
  '12345678910',
  '0987654321',
  '1111111111',
  'qwertyuiop',
  'qwerty12345',
  'qwerty123456',
  'password12',
  'password123',
  'password1234',
  'passw0rd123',
  'iloveyou12',
  'iloveyou123',
  'abcdefghij',
  'abcd123456',
  'football123',
  'baseball123',
  'welcome123',
  'princess123',
  'sunshine123',
  'superman123',
  'asdfghjkl1',
  '1q2w3e4r5t',
  '1qaz2wsx3edc',
  'letmein123',
  'contraseña',
  'contrasena',
  'contrasena123',
  'mirabrilla',
  'mirabrilla1',
  'mirabrilla123',
]);

/** Why a password of allowed length is still a bad idea, or null. */
export function passwordProblem(password: string, email: string): string | null {
  const p = password.toLowerCase();
  const name = email.split('@')[0]?.toLowerCase() ?? '';
  if (new Set(p).size < 4) return 'Use more different characters';
  if (COMMON.has(p)) return 'This password is on the list of the most common ones';
  if (p === email.toLowerCase() || (name.length >= 6 && p.includes(name))) return 'Do not use your email address';
  return null;
}
