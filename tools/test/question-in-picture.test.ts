import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { afterAll, describe, expect, it } from 'vitest';
import { colours } from '../../apps/mobile/src/ui/theme/colours.ts';
import { PAPER, readPng, whatLiesThere } from '../question-in-picture.mjs';

type Colour = readonly number[];
type Paint = (x: number, y: number) => Colour;
const WIDTH = 100;
const HEIGHT = 216;

/** In the words of the standard: "whichever of the three is nearest to left + above - above left, in this order". */
function nearest(left: number, above: number, corner: number): number {
  const all = [left, above, corner];
  const far = all.map((one) => Math.abs(left + above - corner - one));
  return all[far.indexOf(Math.min(...far))]!;
}
const WAYS: Array<(left: number, above: number, corner: number) => number> = [
  () => 0,
  (left) => left,
  (_, above) => above,
  (left, above) => Math.floor((left + above) / 2),
  nearest,
];

interface Writing {
  bits?: number;
  /** With a fourth number for each point: how much of it can be seen through. */
  clear?: boolean;
  /** How each line is written, all five in turn if nobody says otherwise. */
  ways?: number[];
  kind?: number;
}
/** A picture as a phone writes it. */
function png(paint: Paint, { bits = 8, clear, ways = [0, 1, 2, 3, 4], kind }: Writing = {}): Buffer {
  const line = (y: number): number[] =>
    Array.from({ length: WIDTH }, (_, x) => [...paint(x, y), ...(clear ? [255] : [])])
      .flat()
      .flatMap((byte) => (bits === 16 ? [byte, 77] : [byte]));
  const size = ((clear ? 4 : 3) * bits) / 8;
  const lines = Array.from({ length: HEIGHT }, (_, y) => {
    const [here, above, way] = [line(y), y ? line(y - 1) : [], ways[y % ways.length]!];
    const from = (i: number) => WAYS[way]!(here[i - size] ?? 0, above[i] ?? 0, (i >= size && above[i - size]) || 0);
    return Buffer.from([way, ...here.map((byte, i) => (byte - from(i)) & 255)]);
  });
  const part = (name: string, content: Buffer): Buffer => {
    const long = Buffer.alloc(4);
    long.writeUInt32BE(content.length);
    // nobody looks at the four bytes of the sum
    return Buffer.concat([long, Buffer.from(name), content, Buffer.alloc(4)]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(WIDTH, 0);
  head.writeUInt32BE(HEIGHT, 4);
  head.set([bits, kind ?? (clear ? 6 : 2)], 8);
  const packed = deflateSync(Buffer.concat(lines));
  return Buffer.concat([
    Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'),
    part('IHDR', head),
    part('iCCP', Buffer.from('a profile of colours')),
    // big pictures come in many pieces
    part('IDAT', packed.subarray(0, 40)),
    part('IDAT', packed.subarray(40)),
    part('IEND', Buffer.alloc(0)),
  ]);
}

const NIGHT = [74, 68, 84];
const inside = (left: number, top: number, right: number, bottom: number, colour: Colour): Paint => {
  return (x, y) => (x >= left && x < right && y >= top && y < bottom ? colour : NIGHT);
};
/** The card with its twelve keys, which are a little lighter than paper. */
const question: Paint = (x, y) => {
  const card = inside(4, 30, 96, 186, PAPER)(x, y);
  return card === PAPER && y > 100 && y < 165 && x % 31 > 5 && y % 17 > 3 ? [255, 253, 246] : card;
};
/** As the first real phone drew it: laid out by a habit that no browser has (apps/mobile/src/ui/controls/Toy.tsx). */
const squeezed: Paint = (x, y) => {
  const card = inside(4, 4, 96, 212, PAPER)(x, y);
  return card === PAPER && y > 35 && y < 94 && x % 31 > 5 && y % 17 > 3 ? [255, 253, 246] : card;
};
const button = inside(18, 128, 82, 139, PAPER);
const page = inside(0, 14, 100, 216, PAPER);
/** As good as noise: every byte is different from its neighbours. */
const colourful: Paint = (x, y) => [(x * 37 + y * 11) & 255, (x * y * 7) & 255, (255 - x * 2 + y * y) & 255];

describe('the question for a grown-up in a picture of a phone', () => {
  it('is found by the paper of the app', () => {
    expect(`#${Buffer.from(PAPER).toString('hex')}`).toBe(colours.paper);
  });

  it('reads every point, however the picture was written', () => {
    const all = (at: Paint) =>
      Array.from({ length: HEIGHT * WIDTH }, (_, i) => at(i % WIDTH, Math.floor(i / WIDTH))).join(' ');
    const painted = all(colourful);
    for (const bits of [8, 16])
      for (const clear of [false, true])
        for (const ways of [[0], [1], [2], [3], [4], [4, 3, 2, 1, 0]]) {
          const picture = readPng(png(colourful, { bits, clear, ways }));
          const how = `${bits} bit, ${clear ? 'with' : 'without'} transparency, ways ${ways}`;
          expect([picture.width, picture.height], how).toEqual([WIDTH, HEIGHT]);
          expect(all(picture.at) === painted, how).toBe(true);
        }
  });

  it('is there when its card lies over something else, also on a screen with slightly different colours', () => {
    expect(whatLiesThere(readPng(png(question)))).toBe('card');
    const other: Paint = (x, y) => question(x, y).map((colour) => Math.max(0, colour - 5));
    expect(whatLiesThere(readPng(png(other)))).toBe('card');
  });

  it('is not there on a page with a button, nor when the system asks something itself', () => {
    expect(whatLiesThere(readPng(png(button)))).toBe('nothing');
    const ofTheSystem = inside(8, 60, 92, 160, [255, 255, 255]);
    expect(whatLiesThere(readPng(png(ofTheSystem)))).toBe('nothing');
  });

  it('is still there when an app of the emulator says over it that it hangs', () => {
    // as in the first picture of the native run 52759565744: "... isn't responding", "Close app", "Wait"
    const hangs: Paint = (x, y) => (x >= 6 && x < 94 && y >= 90 && y < 133 ? [242, 241, 246] : question(x, y));
    expect(whatLiesThere(readPng(png(hangs)))).toBe('card');
  });

  it('is not mistaken for a page of the family that has opened without a question', () => {
    expect(whatLiesThere(readPng(png(page)))).toBe('page');
  });

  it('is not enough when it goes from the upper to the lower edge: nobody can read it then', () => {
    expect(whatLiesThere(readPng(png(squeezed)))).toBe('squeezed');
    // one of the two edges says it already
    for (const [top, bottom] of [
      [4, 186],
      [30, 212],
    ] as const)
      expect(whatLiesThere(readPng(png(inside(4, top, 96, bottom, PAPER))))).toBe('squeezed');
  });

  it('is not guessed in any other kind of picture', () => {
    expect(() => readPng(png(question, { kind: 3 }))).toThrow('no picture of a phone');
    // without a single point there is nothing that is not paper
    for (const side of [16, 20]) {
      const empty = png(question);
      empty.writeUInt32BE(0, side);
      expect(() => readPng(empty)).toThrow('no picture of a phone');
    }
  });
});

describe('the command for the scripts', () => {
  const folder = mkdtempSync(join(tmpdir(), 'question-'));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  function says(picture: Buffer): string {
    const file = join(folder, 'picture.png');
    writeFileSync(file, picture);
    const command = fileURLToPath(new URL('../question-in-picture.mjs', import.meta.url));
    return spawnSync(process.execPath, [command, file], { encoding: 'utf8' }).stdout.trim();
  }

  it('has a word for everything, and none for a picture that was never finished', () => {
    expect(says(png(question))).toBe('card');
    expect(says(png(button))).toBe('nothing');
    expect(says(png(page))).toBe('page');
    expect(says(png(squeezed))).toBe('squeezed');
    for (const half of [Buffer.alloc(0), png(question).subarray(0, 200)]) expect(says(half)).toBe('');
  });
});
