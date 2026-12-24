/** Drawn portraits of the speaking cast with all eight faces. They stand in until the painted pictures are on the phone. */
import type { StoryBeat } from '@game/core';
import type { Drawing } from './draw.ts';
import { blob, box, cord, curve, fill, heart, inside, line, oval, poly, scallop, solid, stroke, T, tone, twin } from './draw.ts';

export type Face = NonNullable<StoryBeat['face']>;
export const FACES: readonly Face[] = ['happy', 'worried', 'laughing', 'sad', 'surprised', 'proud', 'grumpy', 'calm'];
export type CastId = 'wick' | 'nana' | 'hurry' | 'rushling' | 'narrator';

const INK = '#2b2540';
const MOUTH = '#7a2540';

interface FacePlace {
  x: number;
  y: number;
  /** Distance of an eye from the middle. */
  gap: number;
  /** Radius of an eye. */
  eye: number;
  /** Distance from the eyes down to the mouth. */
  drop: number;
  /** Half width of the mouth. */
  mouth: number;
  brow?: string;
}

/** Eyes, brows and mouth for one feeling. Readable from the shape alone. */
export function expression(face: Face, { x, y, gap, eye, drop, mouth, brow = INK }: FacePlace): Drawing {
  const left = x - gap;
  const right = x + gap;
  const my = y + drop;
  const w = eye * 0.62;
  const open = (k = 1, look = 0): Drawing =>
    [left, right].flatMap((ex) => [...fill(oval(ex, y + look, eye * k, eye * 1.28 * k), INK), ...fill(oval(ex - eye * 0.32, y + look - eye * 0.5, eye * 0.36), '#ffffff')]);
  const arcs = (up: boolean): Drawing => {
    const b = up ? -eye * 1.5 : eye * 1.3;
    return stroke([left, right].map((ex) => `M${ex - eye * 1.25} ${y}Q${ex} ${y + b} ${ex + eye * 1.25} ${y}`).join(''), INK, w * 1.35);
  };
  const brows = (inner: number, outer: number, lift = eye * 2.3): Drawing =>
    stroke(`M${left - eye * 1.2} ${y - lift + outer}L${left + eye * 1.1} ${y - lift + inner}M${right + eye * 1.2} ${y - lift + outer}L${right - eye * 1.1} ${y - lift + inner}`, brow, w * 1.3);
  const smile = (depth: number, width = mouth): Drawing => stroke(`M${x - width} ${my}Q${x} ${my + depth} ${x + width} ${my}`, INK, w * 1.2);
  const laugh = (depth: number): Drawing => {
    const d = `M${x - mouth} ${my - 0.6}H${x + mouth}Q${x + mouth * 0.9} ${my + depth} ${x} ${my + depth}T${x - mouth} ${my - 0.6}Z`;
    return [...fill(d, MOUTH), ...inside(d, fill(oval(x, my + depth, mouth * 0.7, depth * 0.42), '#fb8fb4')), ...stroke(d, INK, w * 0.95)];
  };
  switch (face) {
    case 'happy':
      return [...open(), ...brows(-0.2, 0.3, eye * 2.5), ...smile(mouth * 0.95)];
    case 'worried':
      return [...open(1.05), ...brows(-eye * 0.7, eye * 0.5), ...stroke(`M${x - mouth * 0.7} ${my + 0.8}q${mouth * 0.35} ${-mouth * 0.42} ${mouth * 0.7} 0t${mouth * 0.7} 0`, INK, w * 1.2)];
    case 'laughing':
      return [...arcs(true), ...brows(-0.4, 0.2, eye * 2.9), ...laugh(mouth * 1.15)];
    case 'sad':
      return [...open(0.95, eye * 0.2), ...brows(-eye * 0.9, eye * 0.7), ...stroke(`M${x - mouth * 0.7} ${my + mouth * 0.4}Q${x} ${my - mouth * 0.35} ${x + mouth * 0.7} ${my + mouth * 0.4}`, INK, w * 1.2)];
    case 'surprised':
      return [
        ...[left, right].flatMap((ex) => [...fill(oval(ex, y, eye * 1.55, eye * 1.8), '#ffffff'), ...stroke(oval(ex, y, eye * 1.55, eye * 1.8), INK, w * 0.7), ...fill(oval(ex, y, eye * 0.72, eye * 0.9), INK)]),
        ...brows(-0.3, 0.3, eye * 3.3),
        ...fill(oval(x, my + mouth * 0.35, mouth * 0.42, mouth * 0.58), MOUTH),
        ...stroke(oval(x, my + mouth * 0.35, mouth * 0.42, mouth * 0.58), INK, w * 0.8),
      ];
    case 'proud':
      return [...arcs(false), ...brows(-0.6, -0.2, eye * 2.6), ...stroke(`M${x - mouth * 0.8} ${my - 0.3}Q${x + mouth * 0.1} ${my + mouth * 1.1} ${x + mouth} ${my - mouth * 0.3}`, INK, w * 1.2)];
    case 'grumpy':
      return [...open(0.95), ...brows(eye * 0.95, -eye * 0.35), ...stroke(`M${x - mouth * 0.75} ${my + mouth * 0.32}Q${x} ${my - mouth * 0.12} ${x + mouth * 0.75} ${my + mouth * 0.32}`, INK, w * 1.35)];
    case 'calm':
      return [...open(0.95), ...stroke(`M${left - eye * 1.3} ${y - eye * 0.7}H${left + eye * 1.3}M${right - eye * 1.3} ${y - eye * 0.7}H${right + eye * 1.3}`, INK, w * 1.2), ...smile(mouth * 0.6, mouth * 0.75)];
  }
}

const cheeks = (x: number, y: number, gap: number, r: number, colour: string): Drawing => [...fill(oval(x - gap, y, r, r * 0.68), colour, 0.75), ...fill(oval(x + gap, y, r, r * 0.68), colour, 0.75)];

const flameShape = 'M23.4 2.6C25 9.6 38.6 16 38.6 28.6C38.6 38 32.4 44.4 24 44.4S9.4 38 9.4 28.6C9.4 21.4 14.6 19 16 12.6C18.4 14 19.6 15.6 20 17.6C22.4 13.4 23.6 8.6 23.4 2.6Z';
const flameCore = 'M23.6 15.4C25.6 20 34 23.4 34 31.4C34 37.6 29.6 41.4 24 41.4S14 37.6 14 31.4C14 27 17.4 25.4 18.6 21.6C20.4 22.6 21 23.4 21.4 24.6C22.8 22 23.6 19 23.6 15.4Z';

const wick = (face: Face): Drawing => [
  ...solid(flameShape, T.orange, { depth: 3.6 }),
  ...solid(flameCore, T.lemon, { rim: 0, depth: 1.8 }),
  ...cheeks(24, 35, 7.8, 2, '#ff8f5a'),
  ...expression(face, { x: 24, y: 30.4, gap: 5, eye: 2.1, drop: 5.2, mouth: 3.7, brow: '#a63d0c' }),
];

const NANA_SKIN = tone('#c98d63', { shade: '#b2744b', rim: '#5f3420' });
const HAIR = tone('#e9e4ee', { shade: '#c9c0d6', light: '#ffffff', rim: '#7b7190' });
const GLASS = '#5b2a5f';
const nana = (face: Face): Drawing => [
  ...solid(oval(24, 7.4, 6.4, 5.8), HAIR, { rim: 1.8, depth: 1.8 }),
  ...cord(line([14.6, 10.4], [33.6, 3.8]), T.berry, 1.4, 1),
  ...fill(oval(33.8, 3.8, 2), T.berry.base),
  ...solid(twin(24, [[24, 32], [33, 33.4], [41.6, 39], [43, 47], [24, 49]], 0.75), T.violet, { depth: 2.6 }),
  ...solid(poly([[17.6, 33], [24, 41], [30.4, 33], [24, 36]], 1), T.cream, { rim: 1.4, depth: 0.8 }),
  ...solid(oval(24, 44, 1.6), T.honey, { rim: 1, depth: 0.5 }),
  ...solid(twin(24, [[24, 8.4], [34.4, 10], [39.4, 19], [38, 29], [24, 34]]), HAIR, { depth: 2.4 }),
  ...solid(twin(24, [[24, 12.6], [32.6, 15], [35.4, 23], [32.4, 32], [24, 36.4]]), NANA_SKIN, { rim: 1.9, depth: 2.4 }),
  ...solid('M12.4 23C12 14.4 17 10.4 24 10.4C24 16 18.6 17.4 12.4 23Z', HAIR, { rim: 1.7, depth: 1.6 }),
  ...solid('M35.6 23C36 14.4 31 10.4 24 10.4C24 16 29.4 17.4 35.6 23Z', HAIR, { rim: 1.7, depth: 1.6 }),
  ...cheeks(24, 28.4, 7.8, 2.2, '#e8735f'),
  ...expression(face, { x: 24, y: 23.4, gap: 5, eye: 1.7, drop: 6.8, mouth: 3.6, brow: '#8d7f9d' }),
  ...stroke(oval(18.8, 23.6, 4.5) + oval(29.2, 23.6, 4.5) + line([23.2, 23.2], [24.8, 23.2]), GLASS, 1.5),
  ...stroke(line([16.4, 21.4], [18, 20]) + line([26.8, 21.4], [28.4, 20]), '#ffffff', 1.2, 0.9),
  ...stroke('M22.8 26.6Q24 27.6 25.2 26.6', NANA_SKIN.rim, 1.2),
];

const HURRY_SKIN = tone('#efe0d8', { shade: '#d6c2bd', light: '#fffaf6', rim: '#5d5068' });
const HURRY_HAT = tone('#5b6394', { rim: '#262a52' });
const HURRY_HAIR = tone('#a7a3b8', { shade: '#8b86a0', rim: '#453f5c' });
const hurry = (face: Face): Drawing => [
  ...solid(twin(24, [[24, 35], [32, 36], [40.6, 41], [42, 48], [24, 50]], 0.75), T.slate, { depth: 2.4 }),
  ...solid(poly([[14.4, 32], [22.8, 41], [14, 43.6]], 1.4), T.white, { rim: 1.6, depth: 1 }),
  ...solid(poly([[33.6, 32], [25.2, 41], [34, 43.6]], 1.4), T.white, { rim: 1.6, depth: 1 }),
  // hat with a clock that is always five minutes late
  ...solid(box(14.6, 0.6, 18.8, 12.4, [3, 1]), HURRY_HAT, { rim: 1.8, depth: 2 }),
  ...solid(oval(24, 6.8, 4.4), T.white, { rim: 1.5, depth: 0.8 }),
  ...stroke(line([24, 6.8], [24, 4.4]) + line([24, 6.8], [25.8, 7.8]), INK, 1.1),
  ...solid(twin(24, [[24, 11.4], [31.8, 13], [33.6, 22], [31.6, 33.4], [24, 39.6]]), HURRY_SKIN, { rim: 1.9, depth: 2.4 }),
  ...solid(blob([[14.6, 24], [12, 18], [9.6, 15.4], [13.4, 14.6], [11.4, 11.4], [16.4, 12.4], [18.6, 13.6], [16.6, 18]], 0.7), HURRY_HAIR, { rim: 1.6, depth: 1.2 }),
  ...solid(blob([[33.4, 24], [36, 18], [38.4, 15.4], [34.6, 14.6], [36.6, 11.4], [31.6, 12.4], [29.4, 13.6], [31.4, 18]], 0.7), HURRY_HAIR, { rim: 1.6, depth: 1.2 }),
  ...solid(box(10.4, 10.6, 27.2, 3.8, 1.9), HURRY_HAT, { rim: 1.6, depth: 0.8 }),
  ...expression(face, { x: 24, y: 21, gap: 4.2, eye: 1.6, drop: 12.2, mouth: 2.9, brow: '#4d475f' }),
  ...solid(oval(24, 26, 2.6, 3), tone('#efa89a', { rim: '#8a4a50' }), { rim: 1.3, depth: 1 }),
  ...cord(curve([[24, 30], [20.6, 31.4], [16.4, 30.4], [15, 27.4], [17, 26.4]], false), HURRY_HAIR, 1.3, 0.9),
  ...cord(curve([[24, 30], [27.4, 31.4], [31.6, 30.4], [33, 27.4], [31, 26.4]], false), HURRY_HAIR, 1.3, 0.9),
];

const PLANNER = tone('#fffaf0', { shade: '#e9dcc4', light: '#ffffff', rim: '#7a6a88' });
const rushling = (face: Face): Drawing => [
  ...cord(curve([[17.4, 38], [16.6, 42.4], [13.4, 45]]), T.slate, 2, 1.1),
  ...cord(curve([[30.6, 38], [31.4, 42.4], [34.6, 45]]), T.slate, 2, 1.1),
  ...cord(curve([[9.4, 27], [5, 25], [4.4, 20.6]]), T.slate, 1.8, 1.1),
  ...cord(curve([[38.6, 27], [43, 25], [43.6, 20.6]]), T.slate, 1.8, 1.1),
  ...solid(box(8.8, 7.4, 30.4, 32.6, 4), PLANNER, { depth: 2.8 }),
  ...inside(box(8.8, 7.4, 30.4, 32.6, 4), [...fill('M8 6H40V14.6H8Z', T.coral.base), ...stroke('M12 33.8H27M12 37H22', '#cdbfd8', 1.4)]),
  ...stroke(box(8.8, 7.4, 30.4, 32.6, 4), PLANNER.rim, 2.1),
  ...stroke('M14 4.4V10.4M20.6 4.4V10.4M27.4 4.4V10.4M34 4.4V10.4', T.slate.rim, 3.2),
  ...stroke('M14 4.8V10M20.6 4.8V10M27.4 4.8V10M34 4.8V10', T.steel.base, 1.5),
  ...solid(poly([[29.4, 30.4], [37.4, 29.6], [37.8, 37.2], [30, 37.8]], 1), T.lemon, { rim: 1.2, depth: 1 }),
  ...cheeks(24, 26.8, 9, 2, '#ffb3a6'),
  ...expression(face, { x: 24, y: 21.6, gap: 5.8, eye: 2, drop: 6, mouth: 4, brow: '#5d5372' }),
];

const narrator = (): Drawing => [
  ...solid('M24 14C18 9.4 10.4 8.6 3.6 10.6V41.4C10.4 39.6 18 40.4 24 44.6Z', T.cream, { depth: 2.6 }),
  ...solid('M24 14C30 9.4 37.6 8.6 44.4 10.6V41.4C37.6 39.6 30 40.4 24 44.6Z', T.cream, { depth: 2.6 }),
  ...stroke('M8 18.4Q14 17.4 19.4 20M8 25Q14 24 19.4 26.6M8 31.6Q14 30.6 19.4 33.2', T.sand.shade, 2.2),
  ...solid(heart(34, 25.4, 13, 12), T.coral, { rim: 1.7, depth: 1.6 }),
  ...solid(scallop(24, 7, 4.6, 6, 0.9), T.honey, { rim: 1.5, depth: 1 }),
];

export const castDrawing = (who: CastId, face: Face = 'happy'): Drawing =>
  who === 'wick' ? wick(face) : who === 'nana' ? nana(face) : who === 'hurry' ? hurry(face) : who === 'rushling' ? rushling(face) : narrator();

/** Pictures behind the cast, so that everyone keeps their own colour in a conversation. */
export const CAST_COLOURS: Record<CastId, string> = { wick: '#ffb648', nana: '#b28adf', hurry: '#8d97b8', rushling: '#f4a08c', narrator: '#e8c987' };
