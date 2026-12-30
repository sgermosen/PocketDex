import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { explain } from '../src/environment.ts';
import { shortAddress, trustHops } from '../src/http/network.ts';
import { addDays, monthStart, utcDay } from '../src/lib/clock.ts';
import {
  base32,
  checkOtp,
  cleanCode,
  fromBase32,
  newCode,
  newOtpSecret,
  otpAt,
  otpStep,
  otpUri,
} from '../src/lib/codes.ts';
import { isWeakKey, Lookup, parseKeyRing, safeEqual, Vault } from '../src/lib/crypto.ts';
import { Passwords, PasswordsBusy, passwordProblem } from '../src/lib/passwords.ts';
import { PlainError } from '../src/lib/plain-error.ts';
import { every, spanOf } from '../src/lib/spans.ts';
import { zeroBits } from '../src/services/devices.ts';

const ring = (...ids: string[]) =>
  parseKeyRing(ids.map((id) => `${id}:${Buffer.alloc(32, id).toString('base64')}`).join(','));

describe('sealed texts', () => {
  it('open only with their key and at their place', () => {
    const vault = new Vault(ring('a'));
    const sealed = vault.seal('somebody@example.com', 'email:1');
    expect(sealed).not.toContain('somebody');
    expect(vault.seal('somebody@example.com', 'email:1')).not.toBe(sealed);
    expect(vault.open(sealed, 'email:1')).toBe('somebody@example.com');
    expect(() => vault.open(sealed, 'email:2')).toThrow();
    expect(() => new Vault(ring('b')).open(sealed, 'email:1')).toThrow(/No data key with id "a"/);
    const [id, iv, tag, data] = sealed.split('.') as [string, string, string, string];
    expect(() => vault.open([id, iv, tag, `${data.slice(0, -2)}AA`].join('.'), 'email:1')).toThrow();
    // a shorter tag would be easier to guess
    expect(() => vault.open([id, iv, tag.slice(0, 6), data].join('.'), 'email:1')).toThrow();
  });

  it('still open after a new key was put in front', () => {
    const old = new Vault(ring('a')).seal('text', 'x');
    const vault = new Vault(ring('b', 'a'));
    expect(vault.open(old, 'x')).toBe('text');
    expect(vault.seal('text', 'x').startsWith('b.')).toBe(true);
  });

  it('need keys that nobody can guess', () => {
    expect(() => parseKeyRing('')).toThrow('there is no key');
    expect(() => parseKeyRing('a:AAAA')).toThrow('must have 32 bytes');
    expect(() => parseKeyRing('no id here')).toThrow('"id:base64"');
    const key = randomBytes(32).toString('base64');
    expect(() => parseKeyRing(`a:${key},a:${key}`)).toThrow('same id');
    expect(isWeakKey(key)).toBe(false);
    expect(isWeakKey(Buffer.from('correct horse battery staple 123').toString('base64'))).toBe(true);
    expect(isWeakKey(Buffer.alloc(32, 'ab').toString('base64'))).toBe(true);
  });

  it('are found by a hash that depends on the kind', () => {
    const lookup = new Lookup(Buffer.alloc(32, 1));
    expect(lookup.hash('email', 'x')).toBe(lookup.hash('email', 'x'));
    expect(lookup.hash('email', 'x')).not.toBe(lookup.hash('pair', 'x'));
    expect(lookup.hash('email', 'x')).not.toBe(new Lookup(Buffer.alloc(32, 2)).hash('email', 'x'));
    expect(safeEqual('abc', 'abc') && !safeEqual('abc', 'abd') && !safeEqual('abc', 'ab')).toBe(true);
  });
});

describe('passwords', () => {
  const cost = { logN: 8, r: 8, p: 1 };

  it('are salted, peppered, and written in one form', async () => {
    const passwords = new Passwords(ring('p1'), cost);
    const hash = await passwords.hash('Straße 42 walk');
    expect(hash).toMatch(/^scrypt\$8\$8\$1\$p1\$/);
    expect(await passwords.hash('Straße 42 walk')).not.toBe(hash);
    expect(await passwords.verify('Straße 42 walk', hash)).toEqual({ ok: true, outdated: false });
    // the same letters from another keyboard
    expect((await passwords.verify('Stra\u00dfe 42 walk'.normalize('NFD'), hash)).ok).toBe(true);
    expect((await passwords.verify('strasse 42 walk', hash)).ok).toBe(false);
    expect((await new Passwords(ring('p2'), cost).verify('Straße 42 walk', hash)).ok).toBe(false);
  });

  it('are hashed again after a change of cost or pepper', async () => {
    const hash = await new Passwords(ring('p1'), cost).hash('walk in the park');
    const now = new Passwords(ring('p2', 'p1'), { ...cost, logN: 9 });
    expect(await now.verify('walk in the park', hash)).toEqual({ ok: true, outdated: true });
    expect(await now.verify('wrong', hash)).toEqual({ ok: false, outdated: false });
  });

  it('take the same time when there is no such account', async () => {
    const slow = new Passwords(ring('p'), { logN: 13, r: 8, p: 1 });
    const hash = await slow.hash('walk in the park');
    const time = async (stored: string | null) => {
      const start = process.hrtime.bigint();
      await slow.verify('wrong password', stored);
      return Number(process.hrtime.bigint() - start);
    };
    // in turns, and the quickest of each: a busy machine makes a measurement longer, never shorter. There five of them may be too few
    let [known, unknown] = [Infinity, Infinity];
    const apart = (): number => Math.max(known, unknown) / Math.min(known, unknown);
    for (let i = 0; i < 5 || (i < 40 && apart() >= 2.5); i++) {
      known = Math.min(known, await time(hash));
      unknown = Math.min(unknown, await time(null));
    }
    expect(apart()).toBeLessThan(2.5);
    expect(await slow.verify('x', 'not a hash')).toEqual({ ok: false, outdated: false });
  }, 30_000);

  it('wait in a line that is not endless', async () => {
    const passwords = new Passwords(ring('p'), cost, 2);
    const all = await Promise.allSettled(Array.from({ length: 150 }, () => passwords.verify('x', null)));
    const refused = all.filter((r) => r.status === 'rejected');
    expect(refused).toHaveLength(48);
    expect(refused.every((r) => r.reason instanceof PasswordsBusy)).toBe(true);
    expect((await passwords.verify('x', null)).ok).toBe(false);
  });

  it.each([
    ['Password123', 'on the list'],
    ['aaaaaaaaaaaab', 'different characters'],
    ['happy.family@example.com', 'email address'],
    ['happy.family99', 'email address'],
  ])('%s is a bad idea', (password, reason) => {
    expect(passwordProblem(password, 'happy.family@example.com')).toContain(reason);
  });
  it('that are long and own are fine', () => {
    expect(passwordProblem('we walk to the river', 'happy.family@example.com')).toBeNull();
  });
});

describe('codes', () => {
  it('for typing have no vowels and nothing that looks alike', () => {
    for (let i = 0; i < 50; i++) expect(newCode()).toMatch(/^[BCDFGHJKMNPQRSTVWXYZ2-9]{8}$/);
    expect(cleanCode(' bcdf-2345 ')).toBe('BCDF2345');
  });

  it('of authenticator apps follow RFC 6238', () => {
    // test vectors of the RFC, cut to six digits
    const secret = base32(Buffer.from('12345678901234567890'));
    expect([59, 1111111109, 1234567890, 2000000000].map((s) => otpAt(secret, otpStep(s * 1000)))).toEqual([
      '287082',
      '081804',
      '005924',
      '279037',
    ]);
    expect(fromBase32(secret).toString()).toBe('12345678901234567890');
    expect(fromBase32('gezd gnbv').toString()).toBe('12345');
    expect(() => fromBase32('1')).toThrow();
    expect(newOtpSecret()).toMatch(/^[A-Z2-7]{32}$/);
    expect(otpUri(secret, 'My Game', 'a@example.com')).toContain('My%20Game:a%40example.com?secret=');
  });

  it('of authenticator apps work once and forgive a slow clock', () => {
    const secret = newOtpSecret();
    const now = 1_800_000_000_000;
    const code = otpAt(secret, otpStep(now));
    const step = checkOtp(secret, `${code.slice(0, 3)} ${code.slice(3)}`, now + 25_000);
    expect(step).toBe(otpStep(now));
    expect(checkOtp(secret, code, now + 25_000, step!)).toBeNull();
    expect(checkOtp(secret, code, now + 95_000)).toBeNull();
    expect(checkOtp(secret, '', now)).toBeNull();
  });
});

describe('networks', () => {
  it.each([
    ['203.0.113.77', '203.0.113.0/24'],
    ['::ffff:203.0.113.77', '203.0.113.0/24'],
    ['2001:db8:85a3:8d3:1319:8a2e:370:7348', '2001:db8:85a3::/48'],
    ['2001:DB8::1', '2001:db8:0::/48'],
    ['::1', '0:0:0::/48'],
    ['fe80::1%eth0', 'fe80:0:0::/48'],
    ['nonsense', 'unknown'],
  ])('%s is remembered as %s', (address, short) => {
    expect(shortAddress(address)).toBe(short);
  });

  it('believes only as many proxies as there are, and only in the own network', () => {
    const one = trustHops(1);
    expect(
      ['10.0.0.2', '172.18.0.3', '192.168.1.1', '::ffff:172.18.0.3', '127.0.0.1', '::1', 'fd00::2'].every((a) =>
        one(a, 0),
      ),
    ).toBe(true);
    expect(one('10.0.0.2', 1)).toBe(false);
    expect(['203.0.113.7', '2001:db8::1', '172.32.0.1'].some((a) => one(a, 0))).toBe(false);
    expect(trustHops(0)('10.0.0.2', 0)).toBe(false);
  });
});

describe('messages at the terminal', () => {
  it('say what a person can do', () => {
    expect(explain(new PlainError('Do this first'))).toBe('Do this first');
    expect(explain(Object.assign(new Error('port 1'), { code: 'EADDRINUSE' }))).toMatch(/^port 1\n.*PORT$/);
    expect(explain(Object.assign(new Error(''), { code: 'ECONNREFUSED' }))).toContain('Is DATABASE_URL right');
    expect(explain(Object.assign(new Error('relation "players"'), { code: '42P01' }))).toContain('"migrate"');
  });
  it('show everything when it is our mistake', () => {
    expect(explain(new TypeError('x is undefined'))).toMatch(/TypeError: x is undefined\n\s+at /);
    expect(explain('text')).toBe('text');
  });
});

describe('small things', () => {
  it('days and months', () => {
    expect(utcDay(Date.UTC(2027, 0, 1) - 1)).toBe('2026-12-31');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(monthStart(Date.UTC(2027, 1, 28, 23, 59))).toBe(Date.UTC(2027, 1, 1));
  });
  it('spans of time in words', () => {
    const [minute, hour, day] = [60_000, 3_600_000, 86_400_000];
    // how long: never more than it was
    const spans = [0, 1, minute, 2 * minute - 1, 2 * minute, hour - 1, hour, 2 * hour - 1, 47 * hour, 2 * day];
    expect(spans.map(spanOf)).toEqual([
      ...['1 minute', '1 minute', '1 minute', '1 minute', '2 minutes', '59 minutes'],
      ...['1 hour', '1 hour', '1 day', '2 days'],
    ]);
    // how often: exactly
    expect([minute, 10 * minute, 90 * minute, hour, 12 * hour, day, 36 * hour, 7 * day].map(every)).toEqual([
      ...['every minute', 'every 10 minutes', 'every 90 minutes', 'every hour'],
      ...['every 12 hours', 'every day', 'every 36 hours', 'every 7 days'],
    ]);
  });
  it('leading zero bits', () => {
    expect([[255], [127], [0, 255], [0, 1], [0, 0]].map((b) => zeroBits(Buffer.from(b)))).toEqual([0, 1, 8, 15, 16]);
  });
});
