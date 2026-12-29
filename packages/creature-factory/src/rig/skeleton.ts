import type { Assembly, Bone, Piece } from '../assemble.ts';
import { smooth, type Vec3 } from '../geometry/math.ts';

/** The engine on the phone blends every joint of every creature on the processor, so there are few. */
export const MOST_JOINTS = 12;

export interface Joint {
  bone: Bone;
  /** Index of the parent joint, -1 for the root. */
  parent: number;
  /** Rest position relative to the parent. */
  offset: Vec3;
}

export interface Skeleton {
  joints: Joint[];
  /** Joint that moves the parts of a bone; merged bones give the one they were merged into. */
  indexOf(bone: string): number;
  /** Bones that lost their own motion because there were too many. */
  merged: string[];
}

const FIXED = ['ground', 'root', 'body', 'head'];
const WEIGHT: Record<string, number> = { arm: 3, foot: 2.6, wing: 2.4, tail: 1.6, ear: 1.5, flame: 1.4 };

const pairOf = (name: string): string => name.replace(/[LR](_\d+)?$/, '$1');

/** How much would be missed if a bone stood still: its reach times how lively it is. */
function importance(bone: Bone, pieces: readonly Piece[]): number {
  let reach = 0.02;
  for (const piece of pieces) {
    if (piece.bone !== bone.name && !piece.chain?.includes(bone.name)) continue;
    const b = piece.patch.bounds();
    for (let k = 0; k < 3; k++) {
      reach = Math.max(reach, Math.abs(b[k] - bone.pivot[k]), Math.abs(b[k + 3] - bone.pivot[k]));
    }
  }
  const lively = (WEIGHT[bone.kind] ?? 1) * (bone.cheer ? 1.4 : 1);
  return reach * lively * 0.62 ** (bone.link ?? 0);
}

export function buildSkeleton(assembly: Assembly, limit = MOST_JOINTS): Skeleton {
  const kept = new Map(assembly.bones.map((b) => [b.name, b]));
  const into = new Map<string, string>();
  const merged: string[] = [];
  const parentOf = (bone: Bone): string | null => {
    let name = bone.parent;
    while (name && !kept.has(name)) name = into.get(name) ?? null;
    return name;
  };
  while (kept.size > limit) {
    // both sides of a pair go together, a tail loses its last link first
    const scores = new Map<string, number>();
    for (const bone of kept.values()) {
      if (FIXED.includes(bone.name)) continue;
      const pair = pairOf(bone.name);
      scores.set(pair, Math.max(scores.get(pair) ?? 0, importance(bone, assembly.pieces)));
    }
    const [weakest] = [...scores.entries()].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1))[0];
    for (const bone of [...kept.values()]) {
      if (FIXED.includes(bone.name) || pairOf(bone.name) !== weakest) continue;
      into.set(bone.name, parentOf(bone) ?? 'root');
      kept.delete(bone.name);
      merged.push(bone.name);
    }
  }
  const bones = [...kept.values()];
  const place = new Map(bones.map((b, i) => [b.name, i]));
  const indexOf = (name: string): number => {
    let at: string | undefined = name;
    while (at !== undefined && !place.has(at)) at = into.get(at);
    if (at === undefined) throw new Error(`Unknown bone "${name}": there are ${[...place.keys()].join(', ')}`);
    return place.get(at) as number;
  };
  const joints = bones.map((bone): Joint => {
    const parent = parentOf(bone);
    const from = parent ? (kept.get(parent) as Bone).pivot : [0, 0, 0];
    return {
      bone,
      parent: parent ? (place.get(parent) as number) : -1,
      offset: [bone.pivot[0] - from[0], bone.pivot[1] - from[1], bone.pivot[2] - from[2]],
    };
  });
  // parents first, as the clips and the file expect
  if (joints.some((j, i) => j.parent >= i)) return sorted(joints, indexOf, merged);
  return { joints, indexOf, merged };
}

function sorted(joints: readonly Joint[], indexOf: (bone: string) => number, merged: string[]): Skeleton {
  const order: number[] = [];
  const visit = (i: number) => {
    if (order.includes(i)) return;
    if (joints[i].parent >= 0) visit(joints[i].parent);
    order.push(i);
  };
  joints.forEach((_, i) => visit(i));
  const now = new Map(order.map((old, i) => [old, i]));
  return {
    joints: order.map((old) => ({
      ...joints[old],
      parent: joints[old].parent < 0 ? -1 : (now.get(joints[old].parent) as number),
    })),
    indexOf: (bone) => now.get(indexOf(bone)) as number,
    merged,
  };
}

/** Up to two [joint, weight 0..255] pairs that carry a point of a piece. */
export type Weights = [number, number, number, number];

export function weightsOf(piece: Piece, skeleton: Skeleton, spine: readonly [number, number]) {
  const { indexOf } = skeleton;
  const bend = (y: number): Weights => {
    const h = Math.round(smooth(spine[0], spine[1], y) * 255);
    return [indexOf('body'), 255 - h, indexOf('head'), h];
  };
  if (piece.chain) {
    const links = piece.chain.map(indexOf);
    const n = links.length;
    return (_y: number, v: number): Weights => {
      const x = Math.min(n - 1, Math.max(0, v * n - 0.5));
      const j = Math.min(n - 1, Math.floor(x));
      const share = Math.round(smooth(0, 1, x - j) * 255);
      return [links[j], 255 - share, links[Math.min(n - 1, j + 1)], share];
    };
  }
  if (piece.soft) return (y: number, _v: number): Weights => bend(y);
  const fixed: Weights = piece.bone ? [indexOf(piece.bone), 255, 0, 0] : bend(piece.y);
  return (_y: number, _v: number): Weights => fixed;
}
