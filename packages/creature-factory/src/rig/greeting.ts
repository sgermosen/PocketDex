import type { Bone, Piece } from '../assemble.ts';
import { clamp, cross, dot, normalize, radians, subtract, type Vec3 } from '../geometry/math.ts';
import { aroundAxis, multiply, type Quaternion, rotate } from './quaternion.ts';
import type { Skeleton } from './skeleton.ts';

type Turn = readonly [axis: Vec3, angle: number];

/** How an arm greets. */
export interface Greeting {
  /** -1: the arm is on the left of the viewer. */
  side: -1 | 1;
  /** From its rest into the air. */
  raise: readonly Turn[];
  /** Radians up and down while it waves. */
  sway: number;
}

/** A greeting hand is beside the face, never in front of it: so many radians above the horizon, on its own side, a little forwards. */
const LOW = radians(50);
const HIGH = radians(62);
const FORWARD = 0.25;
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
  const flat = Math.hypot(from[0], from[1]);
  const now = Math.atan2(from[1], from[0] * side);
  const wanted = clamp(now, LOW, HIGH);
  // around the shoulder first, so that a hanging arm goes up on the outside and not through the face
  const first: Turn = [[0, 0, side], flat > 0.55 ? wanted - now : 0];
  const there = rotate(aroundAxis(...first), from);
  // whoever keeps a hand in the air already holds it as it was drawn
  const forward = now < LOW ? FORWARD : from[2] / flat;
  const to = normalize([side * Math.cos(wanted), Math.sin(wanted), forward]);
  const second: Turn = [normalize(cross(there, to)), Math.acos(clamp(dot(there, to), -1))];
  return { side, raise: [first, second], sway: Math.min(SWAY, WIDEST / (Math.hypot(...arm) || 1)) };
}

/** The arms that greet: the first of every pair, when it knows how to cheer. */
export const greeters = ({ joints }: Skeleton): Bone[] =>
  joints
    .map(({ bone }) => bone)
    .filter(({ kind, cheer, mirrored, links }) => kind === 'arm' && cheer && !mirrored && !links);

/** up: 0..1 on its way into the air; beat: -1..1 while it waves, 1 is higher. */
export const greetingTurn = ({ side, raise, sway }: Greeting, up: number, beat: number): Quaternion =>
  raise.reduceRight<Quaternion>(
    (turn, [axis, angle]) => multiply(turn, aroundAxis(axis, angle * up)),
    aroundAxis([0, 0, side], sway * beat),
  );
