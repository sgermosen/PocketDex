/** Codes that people type, and time-based one-time codes from authenticator apps (RFC 6238). */
import { createHmac, randomBytes, randomInt } from 'node:crypto';
import { safeEqual } from './crypto.ts';

/** No vowels, so that a code can never spell a word, and nothing that looks like something else. */
const ALPHABET = 'BCDFGHJKMNPQRSTVWXYZ23456789';

/** 28^8 possibilities. Safe together with a short life and limited attempts. */
export const newCode = (length = 8): string =>
  Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

/** What somebody typed, without the spaces and dashes that make it readable. */
export const cleanCode = (typed: string): string => typed.toUpperCase().replace(/[^A-Z0-9]/g, '');

// ---------------------------------------------------------------- authenticator apps

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_S = 30;

export function base32(data: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of data) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
  }
  return bits > 0 ? out + BASE32[(value << (5 - bits)) & 31] : out;
}

export function fromBase32(text: string): Buffer {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of text.toUpperCase().replace(/[\s=-]/g, '')) {
    const digit = BASE32.indexOf(char);
    if (digit < 0) throw new Error('Not a base32 text');
    value = (value << 5) | digit;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
    value &= (1 << bits) - 1;
  }
  return Buffer.from(out);
}

export const newOtpSecret = (): string => base32(randomBytes(20));

/** Address behind the QR code of an authenticator app. */
export const otpUri = (secret: string, issuer: string, account: string): string =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${STEP_S}`;

export const otpStep = (now: number): number => Math.floor(now / 1000 / STEP_S);

export function otpAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', fromBase32(secret)).update(counter).digest();
  const offset = mac[mac.length - 1]! & 15;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/**
 * Accepts the current code and one step before and after. Returns the step that matched, which the caller stores
 * and passes as lastStep next time, so that a code works only once. null = wrong.
 */
export function checkOtp(secret: string, typed: string, now: number, lastStep = 0): number | null {
  const code = typed.replace(/\s/g, '');
  let match: number | null = null;
  for (const step of [otpStep(now) - 1, otpStep(now), otpStep(now) + 1]) {
    if (safeEqual(otpAt(secret, step), code) && step > lastStep) match = step;
  }
  return match;
}
