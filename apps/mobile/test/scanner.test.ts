import encodeQR from 'qr';
import { describe, expect, it } from 'vitest';
import { codeIn, type Pixels } from '../src/services/scanner/read-code.ts';
import { onceUntilGone } from '../src/services/scanner/repeats.ts';

const INVITATION = 'mirabrilla://join?code=BCDF2345';

interface View {
  /** Size of the picture and of the code in it, in pixels. */
  width: number;
  height: number;
  code: number;
  turnDeg?: number;
  /** 0 = straight from the front; 0.3 = clearly from the side. */
  tilt?: number;
  /** 0-1: brightness that is missing on the darker side. */
  shadow?: number;
  noise?: number;
}

/** What a camera would see: a code on white paper on a grey table, turned, tilted, badly lit and with grain. */
function photo(text: string, { width, height, code, turnDeg = 0, tilt = 0, shadow = 0, noise = 0 }: View): Pixels {
  const modules = encodeQR(text, 'raw');
  const count = modules.length;
  const data = new Uint8Array(width * height * 4);
  const rad = (turnDeg * Math.PI) / 180;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x - width / 2;
      const dy = y - height / 2;
      const depth = 1 + (tilt * dx) / code;
      const u = ((dx * Math.cos(rad) + dy * Math.sin(rad)) * depth) / code + 0.5;
      const v = ((dy * Math.cos(rad) - dx * Math.sin(rad)) * depth) / code + 0.5;
      const paper = u > -0.12 && u < 1.12 && v > -0.12 && v < 1.12;
      const ink = modules[Math.floor(v * count)]?.[Math.floor(u * count)] === true;
      const light = 1 - (shadow * x) / width;
      const grey = Math.max(0, Math.min(255, (ink ? 45 : paper ? 225 : 120) * light + random() * noise));
      data.set([grey, grey, grey, 255], (y * width + x) * 4);
    }
  }
  return { data, width, height };
}

describe('finding a code in a picture', () => {
  // 512 pixels: what the scanner cuts out of the camera's picture
  const SQUARE = { width: 512, height: 512 };
  it.each([
    ['held straight', { ...SQUARE, code: 300 }],
    ['small, across the table', { ...SQUARE, code: 110 }],
    ['on its side, because the picture is not turned', { ...SQUARE, code: 260, turnDeg: 90 }],
    ['crooked and from the side', { ...SQUARE, code: 300, turnDeg: 23, tilt: 0.25 }],
    ['in the evening, with grain and a shadow', { ...SQUARE, code: 280, turnDeg: -8, shadow: 0.55, noise: 40 }],
  ] satisfies [string, View][])('reads one that is %s', (_, view) =>
    expect(codeIn(photo(INVITATION, view))).toBe(INVITATION),
  );

  it('reads a long one: a shared globe', () => {
    const globe = `MB1:${'aZ09-_'.repeat(40)}`;
    expect(codeIn(photo(globe, { ...SQUARE, code: 340, turnDeg: 5 }))).toBe(globe);
  });

  it('finds nothing where nothing is', () => {
    expect(codeIn({ data: new Uint8Array(200 * 200 * 4).fill(128), width: 200, height: 200 })).toBeNull();
    expect(codeIn({ data: new Uint8Array(3), width: 200, height: 200 })).toBeNull();
  });
});

describe('a code that stays in front of the camera', () => {
  it('is reported once, and again after it was gone', () => {
    let now = 0;
    const seen: string[] = [];
    const look = onceUntilGone(
      (text) => seen.push(text),
      () => now,
    );
    for (now = 0; now < 10_000; now += 300) look('a');
    expect(seen).toEqual(['a']);
    look('b');
    look('b');
    expect(seen).toEqual(['a', 'b']);
    now += 3_100;
    look('b');
    expect(seen).toEqual(['a', 'b', 'b']);
  });
});
