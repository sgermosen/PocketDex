import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { Blend, SpriteName } from '../../src/stage/look/sprites.ts';
import { drawSprite, SPRITES } from '../../src/stage/look/sprites.ts';

const SIZE = 24;
/** Red (the pictures are white, so all three are the same) and how clear it is, 0 to 1 as in the file. */
function read(name: SpriteName, blend: Blend): Array<{ red: number; seen: number }> {
  const file = Buffer.from(drawSprite(name, blend, SIZE));
  const data = file.indexOf('IDAT');
  const rows = inflateSync(file.subarray(data + 4, data + 4 + file.readUInt32BE(data - 4)));
  const line = SIZE * 4 + 1;
  return Array.from({ length: SIZE * SIZE }, (_, i) => {
    const at = Math.floor(i / SIZE) * line + 1 + (i % SIZE) * 4;
    return { red: rows[at]! / 255, seen: rows[at + 3]! / 255 };
  });
}
const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

describe.each(SPRITES)('%s', (name) => {
  const [paint, light] = [read(name, 'cover'), read(name, 'shine')];

  it('is clear around its shape as paint, and nowhere as light: Android would darken its soft edges', () => {
    expect(Math.min(...paint.map((point) => point.seen))).toBeLessThan(0.02);
    expect(light.every((point) => point.seen === 1)).toBe(true);
  });

  it('gives a dark wall the same light in both ways', () => {
    const wrong = light.map((point, i) => Math.abs(linear(point.red) - linear(paint[i]!.red) * paint[i]!.seen));
    expect(Math.max(...wrong)).toBeLessThan(0.01);
  });
});
