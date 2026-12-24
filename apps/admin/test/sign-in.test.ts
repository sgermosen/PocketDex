/** The forms of the first visit: a good password, the QR code and the addresses of colleagues. */
import { PASSWORD_LENGTH } from '@game/core';
import decodeQR from 'qr/decode.js';
import { describe, expect, it } from 'vitest';
import { passwordProblems } from '../src/pages/sign-in/password-form.tsx';
import { looksLikeEmail } from '../src/pages/staff/add-dialog.tsx';
import { qrPath, qrRows } from '../src/ui/qr.tsx';
import { appLink, fitsNow, fromBase32, newSecret, oneTimeCode, toBase32 } from './fake/totp.ts';

describe('a new password', () => {
  const problems = (current: string, next: string, repeat = next): string[] =>
    Object.keys(passwordProblems({ current, next, repeat }));

  it('is fine when it is long, new and typed twice', () => {
    expect(problems('old password', 'a much better one')).toEqual([]);
    expect(problems('old password', 'x'.repeat(PASSWORD_LENGTH.min))).toEqual([]);
    expect(problems('old password', 'x'.repeat(PASSWORD_LENGTH.max))).toEqual([]);
  });

  it('has the length that the server asks for', () => {
    expect(problems('old password', 'x'.repeat(PASSWORD_LENGTH.min - 1))).toEqual(['next']);
    expect(problems('old password', 'x'.repeat(PASSWORD_LENGTH.max + 1))).toEqual(['next']);
  });

  it('is not the old one, and the repetition is the same', () => {
    expect(problems('the same password', 'the same password')).toEqual(['next']);
    expect(problems('old password', 'a much better one', 'a much better on')).toEqual(['repeat']);
    expect(problems('', '', '')).toEqual(['current', 'next']);
  });
});

it('addresses of colleagues have a name, an @ and a place', () => {
  for (const good of ['ada@example.com', ' ada.l+console@mail.example.org ']) expect(looksLikeEmail(good)).toBe(true);
  for (const bad of ['', 'ada', 'ada@', '@example.com', 'ada@example', 'a b@example.com', 'a@b@c.de'])
    expect(looksLikeEmail(bad)).toBe(false);
});

describe('the QR code', () => {
  /** Paints the code as a camera would see it, `scale` pixels per module. */
  function paint(rows: readonly (readonly boolean[])[], scale: number) {
    const size = rows.length * scale;
    const data = new Uint8ClampedArray(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dark = rows[Math.floor(y / scale)]![Math.floor(x / scale)];
        data.set(dark ? [16, 24, 31, 255] : [255, 255, 255, 255], (y * size + x) * 4);
      }
    }
    return { width: size, height: size, data };
  }

  it('can be read by a camera and says exactly what the server has sent', () => {
    const link = appLink(newSecret(), 'edda.long-name@example.com', 'Mirabrilla Console');
    expect(decodeQR(paint(qrRows(link), 6))).toBe(link);
  });

  it('is drawn module by module', () => {
    const rows = [
      [true, true, false],
      [false, false, false],
      [true, false, true],
    ];
    expect(qrPath(rows)).toBe('M0 0h2v1h-2zM0 2h1v1h-1zM2 2h1v1h-1z');
  });
});

describe('one-time codes of the fake server', () => {
  // RFC 6238, appendix B, last six digits of the SHA-1 column
  const secret = toBase32(Buffer.from('12345678901234567890'));
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1111111111, '050471'],
    [1234567890, '005924'],
    [2000000000, '279037'],
  ])('are the ones of every authenticator app: second %i', (second, code) => {
    expect(oneTimeCode(secret, second * 1000)).toBe(code);
  });

  it('may be half a minute early or late, but not more', () => {
    const at = 1_111_111_109_000;
    const fits = (seconds: number): boolean => fitsNow(secret, oneTimeCode(secret, at), at + seconds * 1000);
    expect([-30, 0, 30].map(fits)).toEqual([true, true, true]);
    expect([-90, 90].map(fits)).toEqual([false, false]);
  });

  it('use a secret that survives being written down', () => {
    const fresh = newSecret();
    expect(fresh).toMatch(/^[A-Z2-7]{32}$/);
    expect(toBase32(fromBase32(fresh.toLowerCase()))).toBe(fresh);
  });
});
