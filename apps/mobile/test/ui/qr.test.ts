import decodeQR from 'qr/decode.js';
import { describe, expect, it } from 'vitest';
import { inviteLink } from '../../src/nav/invite.ts';
import type { QrShape } from '../../src/ui/game/qr-path.ts';
import { qrShape } from '../../src/ui/game/qr-path.ts';

const SCALE = 8;
const QUIET = 4;

/** Draws the shape as our component does and gives it to a scanner. */
function scan({ size, modules, eyes }: QrShape): string {
  const side = (size + QUIET * 2) * SCALE;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  const dark = (x: number, y: number, w: number, h: number, light = false): void => {
    for (let py = (y + QUIET) * SCALE; py < (y + QUIET + h) * SCALE; py++)
      for (let px = (x + QUIET) * SCALE; px < (x + QUIET + w) * SCALE; px++)
        data.fill(light ? 255 : 30, (py * side + px) * 4, (py * side + px) * 4 + 3);
  };
  for (const [, x, y, w] of modules.matchAll(/M(\d+) (\d+)h(\d+)/g)) dark(Number(x), Number(y), Number(w), 1);
  for (const { x, y } of eyes) {
    dark(x, y, 7, 7);
    dark(x + 1, y + 1, 5, 5, true);
    dark(x + 2, y + 2, 3, 3);
  }
  return decodeQR({ width: side, height: side, data });
}

describe('codes for scanners', () => {
  it('say exactly what they should', () => {
    for (const text of [inviteLink('7KQ2M9XW'), 'BCDF2345', 'https://example.com/friend?code=XYZ'])
      expect(scan(qrShape(text))).toBe(text);
  });
  it('the corners are left to the drawing', () => {
    const { size, modules } = qrShape(inviteLink('7KQ2M9XW'));
    expect(size % 4).toBe(1);
    for (const [, x, y] of modules.matchAll(/M(\d+) (\d+)h/g)) expect(Number(x) < 7 && Number(y) < 7).toBe(false);
  });
});
