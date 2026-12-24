/** Eyes, brows and mouth of the speaking cast: eight feelings that can be read from the shape alone. */
import type { StoryBeat } from '@game/core';
import type { Drawing } from './draw.ts';
import { fill, inside, oval, stroke } from './draw.ts';

export type Face = NonNullable<StoryBeat['face']>;
export const FACES: readonly Face[] = ['happy', 'worried', 'laughing', 'sad', 'surprised', 'proud', 'grumpy', 'calm'];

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
    [left, right].flatMap((ex) => [
      ...fill(oval(ex, y + look, eye * k, eye * 1.28 * k), INK),
      ...fill(oval(ex - eye * 0.32, y + look - eye * 0.5, eye * 0.36), '#ffffff'),
    ]);
  const arcs = (up: boolean): Drawing => {
    const b = up ? -eye * 1.5 : eye * 1.3;
    return stroke(
      [left, right].map((ex) => `M${ex - eye * 1.25} ${y}Q${ex} ${y + b} ${ex + eye * 1.25} ${y}`).join(''),
      INK,
      w * 1.35,
    );
  };
  const brows = (inner: number, outer: number, lift = eye * 2.3): Drawing =>
    stroke(
      `M${left - eye * 1.2} ${y - lift + outer}L${left + eye * 1.1} ${y - lift + inner}M${right + eye * 1.2} ${y - lift + outer}L${right - eye * 1.1} ${y - lift + inner}`,
      brow,
      w * 1.3,
    );
  const smile = (depth: number, width = mouth): Drawing =>
    stroke(`M${x - width} ${my}Q${x} ${my + depth} ${x + width} ${my}`, INK, w * 1.2);
  const laugh = (depth: number): Drawing => {
    const d = `M${x - mouth} ${my - 0.6}H${x + mouth}Q${x + mouth * 0.9} ${my + depth} ${x} ${my + depth}T${x - mouth} ${my - 0.6}Z`;
    return [
      ...fill(d, MOUTH),
      ...inside(d, fill(oval(x, my + depth, mouth * 0.7, depth * 0.42), '#fb8fb4')),
      ...stroke(d, INK, w * 0.95),
    ];
  };
  switch (face) {
    case 'happy':
      return [...open(), ...brows(-0.2, 0.3, eye * 2.5), ...smile(mouth * 0.95)];
    case 'worried':
      return [
        ...open(1.05),
        ...brows(-eye * 0.7, eye * 0.5),
        ...stroke(
          `M${x - mouth * 0.7} ${my + 0.8}q${mouth * 0.35} ${-mouth * 0.42} ${mouth * 0.7} 0t${mouth * 0.7} 0`,
          INK,
          w * 1.2,
        ),
      ];
    case 'laughing':
      return [...arcs(true), ...brows(-0.4, 0.2, eye * 2.9), ...laugh(mouth * 1.15)];
    case 'sad':
      return [
        ...open(0.95, eye * 0.2),
        ...brows(-eye * 0.9, eye * 0.7),
        ...stroke(
          `M${x - mouth * 0.7} ${my + mouth * 0.4}Q${x} ${my - mouth * 0.35} ${x + mouth * 0.7} ${my + mouth * 0.4}`,
          INK,
          w * 1.2,
        ),
      ];
    case 'surprised':
      return [
        ...[left, right].flatMap((ex) => [
          ...fill(oval(ex, y, eye * 1.55, eye * 1.8), '#ffffff'),
          ...stroke(oval(ex, y, eye * 1.55, eye * 1.8), INK, w * 0.7),
          ...fill(oval(ex, y, eye * 0.72, eye * 0.9), INK),
        ]),
        ...brows(-0.3, 0.3, eye * 3.3),
        ...fill(oval(x, my + mouth * 0.35, mouth * 0.42, mouth * 0.58), MOUTH),
        ...stroke(oval(x, my + mouth * 0.35, mouth * 0.42, mouth * 0.58), INK, w * 0.8),
      ];
    case 'proud':
      return [
        ...arcs(false),
        ...brows(-0.6, -0.2, eye * 2.6),
        ...stroke(
          `M${x - mouth * 0.8} ${my - 0.3}Q${x + mouth * 0.1} ${my + mouth * 1.1} ${x + mouth} ${my - mouth * 0.3}`,
          INK,
          w * 1.2,
        ),
      ];
    case 'grumpy':
      return [
        ...open(0.95),
        ...brows(eye * 0.95, -eye * 0.35),
        ...stroke(
          `M${x - mouth * 0.75} ${my + mouth * 0.32}Q${x} ${my - mouth * 0.12} ${x + mouth * 0.75} ${my + mouth * 0.32}`,
          INK,
          w * 1.35,
        ),
      ];
    case 'calm':
      return [
        ...open(0.95),
        ...stroke(
          `M${left - eye * 1.3} ${y - eye * 0.7}H${left + eye * 1.3}M${right - eye * 1.3} ${y - eye * 0.7}H${right + eye * 1.3}`,
          INK,
          w * 1.2,
        ),
        ...smile(mouth * 0.6, mouth * 0.75),
      ];
  }
}
