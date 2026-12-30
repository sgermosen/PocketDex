import { describe, expect, it } from 'vitest';
import { Assembly } from '../src/assemble.ts';
import { EXPRESSIONS, type Expression, frameOf, sideOfOne } from '../src/bake/face.ts';
import type { FaceSpec, Look } from '../src/look/types.ts';
import { chalkOn, css, hexToRgb, type Rgb } from '../src/paint/color.ts';
import { drawEye, EYE_FRAMES, EYES, type EyeArt, type EyeFrame, type Side, socketOf } from '../src/paint/eyes.ts';
import { drawMouth } from '../src/paint/mouths.ts';
import type { Canvas2d } from '../src/paint/pen.ts';

/** One filled or stroked shape: its colour and all points of its outline. */
interface Stroke {
  colour: unknown;
  points: number[][];
}

const GRADIENT = { addColorStop: () => undefined };

/** A canvas that notes what is painted on it. */
function notes(draw: (c: Canvas2d) => void): Stroke[] {
  const strokes: Stroke[] = [];
  let points: number[][] = [];
  const known: Record<string, unknown> = {
    beginPath: () => {
      points = [];
    },
    moveTo: (x: number, y: number) => points.push([x, y]),
    lineTo: (x: number, y: number) => points.push([x, y]),
    quadraticCurveTo: (...p: number[]) => points.push([p[0], p[1]], [p[2], p[3]]),
    bezierCurveTo: (...p: number[]) => points.push([p[0], p[1]], [p[2], p[3]], [p[4], p[5]]),
    ellipse: (x: number, y: number, rx: number, ry: number) => points.push([x - rx, y - ry], [x + rx, y + ry]),
    fill: () => strokes.push({ colour: canvas.fillStyle, points }),
    stroke: () => strokes.push({ colour: canvas.strokeStyle, points }),
    createLinearGradient: () => GRADIENT,
    createRadialGradient: () => GRADIENT,
  };
  const canvas = new Proxy(known, { get: (all, key: string) => all[key] ?? (() => undefined) });
  draw(canvas as unknown as Canvas2d);
  return strokes;
}

const art: EyeArt = { kind: 'round', ink: [0.2, 0.12, 0.17], glow: [0.8, 0.5, 0.3], skin: [0.9, 0.7, 0.5] };
const eye = (frame: EyeFrame, side: Side = 1, more: Partial<EyeArt> = {}): Stroke[] =>
  notes((c) => drawEye(c, 2, 2, frame, side, { ...art, ...more }));
const edges = (strokes: Stroke[], axis: 0 | 1): [number, number] => {
  const all = strokes.flatMap((s) => s.points.map((p) => p[axis]));
  return [Math.min(...all), Math.max(...all)];
};

describe('eyebrows', () => {
  it('are painted in a mood, and never when the creature has built ones', () => {
    for (const kind of Object.keys(EYES)) {
      for (const frame of EYE_FRAMES) {
        const painted = eye(frame, 1, { kind });
        const without = eye(frame, 1, { kind, shape: { brow: false } });
        expect(painted.slice(0, without.length), `${kind} ${frame}`).toEqual(without);
      }
    }
    for (const frame of ['sad', 'grumpy', 'wow'] as const) {
      const brow = eye(frame).slice(eye(frame, 1, { shape: { brow: false } }).length);
      expect(brow.length, frame).toBeGreaterThan(0);
      expect(edges(brow, 1)[0], `${frame} sits above the eye`).toBeLessThan(-0.6);
    }
  });

  it('of one eye alone in the middle are the same on both sides', () => {
    for (const frame of ['sad', 'grumpy', 'wow'] as const) {
      const brow = eye(frame, 0).slice(eye(frame, 0, { shape: { brow: false } }).length);
      const [left, right] = edges(brow, 0);
      expect(left, frame).toBeCloseTo(-right, 6);
    }
  });

  it('go down towards the nose in anger, on the left and on the right', () => {
    for (const side of [-1, 1] as const) {
      const [brow] = eye('grumpy', side).slice(eye('grumpy', side, { shape: { brow: false } }).length);
      const lowest = brow.points.reduce((a, b) => (b[1] > a[1] ? b : a));
      expect(Math.sign(lowest[0]), `side ${side}`).toBe(-side);
    }
  });
});

describe('dark skin', () => {
  const night = hexToRgb('#2a1c4a');

  it('gets light lines, every other skin keeps its ink', () => {
    expect(chalkOn(night, art.ink)).toBeDefined();
    expect(chalkOn(hexToRgb('#f2b14c'), art.ink)).toBeUndefined();
    expect(chalkOn(hexToRgb('#8a5a3c'), art.ink)).toBeUndefined();
    expect(chalkOn(night, [0.95, 0.95, 1]), 'a light ink is seen already').toBeUndefined();
  });

  it('shows closed eyes and thin mouths', () => {
    const chalk = chalkOn(night, art.ink) as Rgb;
    for (const frame of ['closed', 'happy'] as const)
      for (const { colour } of eye(frame, 1, { chalk })) expect(colour, frame).toBe(css(chalk));
    const smile = notes((c) => drawMouth(c, 2, 2, 'smile', { ink: art.ink, chalk, tongue: [1, 0.5, 0.5] }));
    expect(smile.map((s) => s.colour)).toEqual(smile.map(() => css(chalk)));
  });
});

describe('the shade around an eye', () => {
  it('leaves the place of the eye free, so that no spot stays when it closes', () => {
    for (const kind of Object.keys(EYES)) {
      const socket = socketOf({ ...art, kind });
      if (!socket) continue;
      // its edge is at two thirds of the way to the end of the shade: nearly half of the eye has none at all
      const [middle, inside] = socket.stops;
      expect(middle, kind).toEqual([0, 0]);
      expect(inside, kind).toEqual([expect.closeTo(0.3, 6), 0]);
      expect(Math.max(...socket.stops.map(([, strength]) => strength)), kind).toBeLessThan(0.3);
      expect(socket.stops.at(-1)?.[1], kind).toBe(0);
    }
  });
});

describe('a wink', () => {
  const shut = (name: Expression, face: FaceSpec): boolean[] =>
    (face.eyes === 1 ? ([1] as const) : ([-1, 1] as const)).map((side) => frameOf(name, side, face) === 'happy');

  it('shuts exactly one eye, the other one when one is always shut', () => {
    expect(shut('wink', {})).toEqual([false, true]);
    expect(shut('wink', { wink: 1 })).toEqual([true, false]);
    expect(shut('wink', { wink: -1 })).toEqual([false, true]);
    expect(shut('wink', { eyes: 1 })).toEqual([true]);
  });

  it('that never ends opens in every feeling', () => {
    const always = EXPRESSIONS.map((name) => shut(name, { wink: -1 }).join());
    expect(always).toEqual(['true,false', 'false,false', 'true,true', ...Array(4).fill('false,false'), 'true,false']);
  });
});

describe('one eye alone', () => {
  const look = (x: number, more: Partial<Look> = {}): Look => ({
    pal: { a: '#f2b14c' },
    parts: [{ id: 'body', shape: 'ball', r: 0.5, at: [0, 0.5, 0] }],
    face: { eyes: 1, x },
    ...more,
  });
  const side = (made: Look, x: number): Side => sideOfOne(made, x, 0.2, new Assembly(made, 0.5).pieces[0]);

  it('is left, right or in the middle, by the place where it sits', () => {
    expect(side(look(-0.3), -0.3)).toBe(-1);
    expect(side(look(0.3), 0.3)).toBe(1);
    expect(side(look(0), 0)).toBe(0);
    expect(side(look(0.05), 0.05)).toBe(0);
  });

  it('stands in the middle of a head that sits beside the middle', () => {
    const aside = look(0.6);
    aside.parts[0].at = [0.6, 0.5, 0];
    expect(side(aside, 0.6)).toBe(0);
  });

  it('is one of a pair when another one has a face of its own', () => {
    const pair = look(-0.08, { faces: [{ eyes: 1, x: 0.08 }] });
    expect(side(pair, -0.08)).toBe(-1);
    expect(side(pair, 0.08)).toBe(1);
  });
});

describe('a whistling mouth', () => {
  it('is one round pair of lips in the middle, without a line beside it that looks like a letter', () => {
    const lips = notes((c) => drawMouth(c, 2, 2, 'whistle', { ink: art.ink, tongue: [1, 0.5, 0.5] }));
    const [left, right] = edges(
      lips.filter(({ colour }) => typeof colour === 'string'),
      0,
    );
    expect(left).toBeCloseTo(-right, 6);
    expect(right).toBeLessThan(0.22);
  });
});
