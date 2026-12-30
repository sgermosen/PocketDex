import type { Bone } from '../assemble.ts';
import { clamp, radians, smooth, TAU, type Vec3 } from '../geometry/math.ts';
import type { LifeSpec, Move } from '../look/types.ts';
import { type Greeting, greetingTurn } from './greeting.ts';
import { aroundAxis, fromAngles, multiply, NO_TURN, type Quaternion, rotate } from './quaternion.ts';
import type { Joint, Skeleton } from './skeleton.ts';

/** What a clip says about one moment; everything else follows from it. Lengths in creature units. */
export interface Drive {
  /** Offset of the whole creature. */
  x: number;
  y: number;
  z: number;
  /** Squash (negative) and stretch (positive). */
  squash: number;
  /** Bending of body and head in degrees: sideways, forwards, around the vertical axis. */
  lean: number;
  nod: number;
  turn: number;
  /** Turns of the whole creature in degrees: around the vertical axis, forwards, sideways (about its middle). */
  spin: number;
  flip: number;
  roll: number;
  /** Size of the whole creature. */
  size: number;
  /** 0..1, limbs go to their happy or their sad position. */
  cheer: number;
  droop: number;
  /** Strength of the small motions of ears, tails, wings. */
  energy: number;
  /** 0..1, the arm goes up to greet; -1..1 while it waves, 1 is higher. */
  hand: number;
  beat: number;
  /** Height of the two feet above the ground. */
  stepLeft: number;
  stepRight: number;
}

export const REST: Drive = {
  x: 0,
  y: 0,
  z: 0,
  squash: 0,
  lean: 0,
  nod: 0,
  turn: 0,
  spin: 0,
  flip: 0,
  roll: 0,
  size: 1,
  cheer: 0,
  droop: 0,
  energy: 1,
  hand: 0,
  beat: 0,
  stepLeft: 0,
  stepRight: 0,
};

export interface JointPose {
  move: Vec3;
  turn: Quaternion;
  scale: Vec3;
}

/** Follow-through: soft parts lag behind when the body jumps or swings. */
export class Springs {
  up = 0;
  side = 0;
  #upSpeed = 0;
  #sideSpeed = 0;
  #last?: { y: number; vy: number; s: number; vs: number };

  step(drive: Drive, dt: number): void {
    const s = drive.x * 1.2 + drive.lean * 0.012 + drive.spin * 0.004;
    const last = this.#last ?? { y: drive.y, vy: 0, s, vs: 0 };
    const vy = (drive.y - last.y) / dt;
    const vs = (s - last.s) / dt;
    const pushUp = this.#last ? clamp((vy - last.vy) / dt, -40, 40) : 0;
    const pushSide = this.#last ? clamp((vs - last.vs) / dt, -30, 30) : 0;
    this.#last = { y: drive.y, vy, s, vs };
    this.#upSpeed += (-190 * this.up - 11 * this.#upSpeed - pushUp) * dt;
    this.up = clamp(this.up + this.#upSpeed * dt, -0.5, 0.5);
    this.#sideSpeed += (-150 * this.side - 10 * this.#sideSpeed - pushSide) * dt;
    this.side = clamp(this.side + this.#sideSpeed * dt, -0.4, 0.4);
  }
}

export interface RigContext {
  skeleton: Skeleton;
  /** Height of the middle of the creature, the centre of a somersault. */
  middle: number;
  life: Required<LifeSpec>;
  pose: Record<string, number[]>;
  /** What every greeting arm has to do, by its bone. */
  greetings: ReadonlyMap<string, Greeting>;
}

export const listOf = (move: Move | Move[] | undefined): Move[] =>
  !move ? [] : typeof move[0] === 'string' ? [move as Move] : (move as Move[]);

/** Fastest motion of a joint in cycles per second: decides how many key frames it needs. */
export const speedOf = (joint: Joint): number =>
  Math.max(0, ...listOf(joint.bone.move).map(([kind, , hz = 0.5]) => (kind === 'flicker' ? 2.8 : hz)));

/** seconds: time inside the clip; cycle: rounds a frequency so that a loop closes. */
export interface Moment {
  seconds: number;
  cycle(hz: number): number;
}

export function poseJoints(rig: RigContext, drive: Drive, springs: Springs, moment: Moment): JointPose[] {
  const { skeleton, middle, pose } = rig;
  return skeleton.joints.map((joint) => {
    const { bone, offset } = joint;
    if (bone.name === 'ground') return { move: [...offset], turn: NO_TURN, scale: [1, 1, 1] };
    if (bone.name === 'root') return poseRoot(drive, middle);
    if (bone.name === 'body') return poseBody(drive, offset, pose.body);
    if (bone.name === 'head') return poseHead(drive, offset, pose.head);
    if (bone.kind === 'foot') return poseFoot(joint, drive, pose[bone.name]);
    return poseLimb(joint, drive, springs, moment, rig);
  });
}

function poseRoot(d: Drive, middle: number): JointPose {
  const turn = fromAngles(radians(d.flip), radians(d.spin), radians(d.roll));
  // somersaults and rolls turn about the middle, pirouettes about the feet
  const centre: Vec3 = [0, middle, 0];
  const [cx, cy, cz] = rotate(turn, centre);
  return {
    move: [d.x - cx * d.size, d.y + centre[1] * d.size - cy * d.size, d.z - cz * d.size],
    turn,
    scale: [d.size, d.size, d.size],
  };
}

function poseBody(d: Drive, offset: Vec3, pose: readonly number[] = [0, 0, 0]): JointPose {
  const wide = 1 - d.squash * 0.62;
  return {
    move: offset,
    turn: fromAngles(
      radians(pose[0] + d.nod * 0.35),
      radians(pose[1] + d.turn * 0.35),
      radians(pose[2] + d.lean * 0.6),
    ),
    scale: [wide, 1 + d.squash, wide],
  };
}

function poseHead(d: Drive, offset: Vec3, pose: readonly number[] = [0, 0, 0]): JointPose {
  const [x, y, z] = [pose[0] * (1 - d.cheer * 0.4), pose[1], pose[2] * (1 - d.cheer * 0.5)];
  return {
    move: offset,
    turn: fromAngles(radians(x + d.nod), radians(y + d.turn * 0.65), radians(z + d.lean)),
    scale: [1, 1, 1],
  };
}

function poseFoot(joint: Joint, d: Drive, pose: readonly number[] = [0, 0, 0]): JointPose {
  const { bone, offset } = joint;
  const lift = bone.pivot[0] < 0 ? d.stepLeft : d.stepRight;
  return {
    move: [offset[0], offset[1] + lift, offset[2] + lift * 0.3],
    turn: fromAngles(radians(pose[0] - lift * 90), radians(pose[1]), radians(pose[2])),
    scale: [1, 1, 1],
  };
}

/** The turn that the pose of the recipe gives to a limb. A tail shares it between its links. */
export function restOf({ name, links }: Bone, pose: Record<string, number[]>): Quaternion {
  const own = pose[name] ?? (links ? pose[name.replace(/_\d+$/, '')] : undefined);
  const k = 1 / (links || 1);
  return own ? fromAngles(radians(own[0] * k), radians(own[1] * k), radians(own[2] * k)) : NO_TURN;
}

function poseLimb(
  joint: Joint,
  d: Drive,
  springs: Springs,
  { seconds: t, cycle }: Moment,
  { pose, greetings }: RigContext,
): JointPose {
  const { bone, offset } = joint;
  const links = bone.links ?? 0;
  const link = bone.link ?? 0;
  let turn = restOf(bone, pose);
  const move: Vec3 = [...offset];
  let scale: Vec3 = [1, 1, 1];
  const flip = bone.mirrored ? -1 : 1;
  // mirrored parts turn the other way
  const twist = (axis: number, angle: number) => {
    if (angle) turn = multiply(aroundAxis(bone.axes[axis], angle * flip), turn);
  };
  const towards = (angles: readonly number[] | undefined, k: number) => {
    if (angles && k) angles.forEach((a, axis) => twist(axis, radians(a) * k));
  };
  towards(bone.cheer, d.cheer);
  towards(bone.droop, d.droop);
  const greeting = greetings.get(bone.name);
  if (d.hand && greeting) turn = multiply(greetingTurn(greeting, d.hand, d.beat), turn);
  const lag = springs.up;
  const swing = springs.side * flip;
  const lively = d.energy;
  const w = links ? (0.5 + (0.9 * link) / links) / links : 1;
  for (const [kind, amount = 10, hz = 0.5, phase = 0, axis = 2] of listOf(bone.move)) {
    const s = Math.sin((t * cycle(hz) + phase - link * 0.13) * TAU);
    const angle = radians(amount);
    if (kind === 'sway') twist(axis, angle * s * w * lively + (lag * 1.3 - swing) * w);
    else if (kind === 'dangle') twist(axis, angle * s * 0.35 * w * lively + (lag * angle * 7 - swing * 0.9) * w);
    else if (kind === 'wag') {
      const gate = 0.35 + 0.65 * smooth(-0.2, 0.6, Math.sin(t * cycle(0.15) * TAU + phase)) + d.cheer;
      twist(axis, angle * s * w * gate * lively - swing * w);
    } else if (kind === 'flap') twist(axis, angle * s * (0.6 + 0.4 * lively));
    else if (kind === 'spin') twist(axis, t * cycle(hz) * TAU);
    else if (kind === 'bob') move[1] += amount * s * lively + lag * 0.12;
    else if (kind === 'pulse') scale = scale.map((v) => v * (1 + amount * s)) as Vec3;
    else if (kind === 'hopper') move[1] += Math.max(0, -lag) * amount + Math.max(0, lag) * amount * 0.4;
    else if (kind === 'flicker') {
      const wave = (rate: number, shift: number) => Math.sin(t * cycle(rate) * TAU + shift);
      const n = wave(1.8, phase) * 0.5 + wave(2.8, 1.7) * 0.3 + wave(0.8, 0) * 0.4;
      const g = 1 - d.droop * 0.4;
      scale = [(1 - n * amount * 0.5) * g, (1 + n * amount) * g, (1 - n * amount * 0.5) * g];
      twist(2, radians(6) * wave(0.43, phase) + lag * 0.8 - swing * 0.6);
    } else throw new Error(`Unknown move "${kind}"`);
  }
  return { move, turn, scale };
}
