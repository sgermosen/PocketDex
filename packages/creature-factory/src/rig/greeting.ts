import type { Bone, Piece } from '../assemble.ts';
import { clamp, cross, dot, normalize, radians, subtract, type Vec3 } from '../geometry/math.ts';
import { aroundAxis, multiply, type Quaternion, rotate } from './quaternion.ts';
import type { Skeleton } from './skeleton.ts';

type Turn = readonly [axis: Vec3, angle: number];

/** How the first arm of a creature greets. */
export interface Greeting {
  /** -1: the arm on the left of the viewer. */
  side: -1 | 1;
  /** From its rest into the air. */
  raise: readonly Turn[];
  /** Radians to both sides while it waves, and the middle between them. */
  sway: number;
  middle: number;
}

/** A greeting hand points up and out: beside the face, never in front of it. */
const RAISED = radians(50);
const FORWARD = 0.25;
/** Whoever holds a hand this high already keeps it there and only waves. */
const HIGH = radians(38);
const SWAY = radians(18);
/** The hand of a long arm would sweep through the whole picture. */
const WIDEST = 0.36;

/** The point of an arm that is farthest from its shoulder. */
export function tipOf(bone: Bone, pieces: readonly Piece[]): Vec3 {
  let far = 0;
  let tip = bone.pivot;
  for (const { patch, ...piece } of pieces) {
    if (piece.bone !== bone.name) continue;
    const p = patch.positions;
    for (let k = 0; k < p.length; k += 3) {
      const d = Math.hypot(p[k] - bone.pivot[0], p[k + 1] - bone.pivot[1], p[k + 2] - bone.pivot[2]);
      if (d <= far) continue;
      far = d;
      tip = [p[k], p[k + 1], p[k + 2]];
    }
  }
  return tip;
}

/** `rest` is the turn that the pose of the recipe gives to the arm. */
export function greetingOf(bone: Bone, pieces: readonly Piece[], rest: Quaternion): Greeting {
  const arm = subtract(tipOf(bone, pieces), bone.pivot);
  const from = normalize(rotate(rest, arm));
  const side = (Math.abs(bone.pivot[0]) > 0.05 ? bone.pivot[0] : from[0]) < 0 ? -1 : 1;
  const sway = Math.min(SWAY, WIDEST / (Math.hypot(...arm) || 1));
  // an arm that is up already waves a little to the outside, away from its own face
  if (from[1] > Math.sin(HIGH)) return { side, raise: [], sway, middle: -side * sway * 0.5 };
  const to = normalize([side * Math.cos(RAISED), Math.sin(RAISED), FORWARD]);
  // around the shoulder first, so that a hanging arm goes up on the outside and not through the face; then the rest of the way
  const hangs = Math.hypot(from[0], from[1]) > 0.55;
  const first: Turn = [[0, 0, side], hangs ? RAISED - Math.atan2(from[1], from[0] * side) : 0];
  const there = rotate(aroundAxis(...first), from);
  const second: Turn = [normalize(cross(there, to)), Math.acos(clamp(dot(there, to), -1))];
  return { side, raise: [first, second], sway, middle: 0 };
}

/** The arms and wings that greet: the first of every pair, when it knows how to cheer. */
export const greeters = ({ joints }: Skeleton): Bone[] =>
  joints
    .map(({ bone }) => bone)
    .filter(({ kind, cheer, mirrored, links }) => /^(arm|wing)$/.test(kind) && cheer && !mirrored && !links);

/** up: 0..1 on its way into the air; beat: -1..1 while it waves. */
export const greetingTurn = ({ raise, sway, middle }: Greeting, up: number, beat: number): Quaternion =>
  raise.reduceRight<Quaternion>(
    (turn, [axis, angle]) => multiply(turn, aroundAxis(axis, angle * up)),
    aroundAxis([0, 0, 1], middle * up + sway * beat),
  );
