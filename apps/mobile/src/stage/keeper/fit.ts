/**
 * Puts models of the asset factory on the keeper. A model that is skinned to joints with our names is worn as it is. All others
 * know nothing about a skeleton: they are scaled into the place of their slot and hang on one joint.
 */
import type { GlbDocument, GlbNode, MeshPart, Quat } from '@game/glb';
import type { V3 } from '../math.ts';
import type { Build } from './build.ts';
import type { Worn } from './keeper.ts';
import { hatPlace } from './keeper.ts';
import { J, skeletonOf } from './moves.ts';

interface Seat {
  joint: number;
  /** The model is scaled until it fits: greatest width and height. */
  width: number;
  height: number;
  /** Where it goes, and which point of the model: -1 = lowest / rear, 0 = middle, 1 = top / front. */
  at: V3;
  up: -1 | 1 | 0;
  forth: -1 | 0 | 1;
}
function seatOf(b: Build, slot: Worn): Seat | null {
  switch (slot) {
    case 'hat':
      return { joint: J.head, width: b.head * 2.5, height: b.head * 2.6, at: hatPlace(b), up: -1, forth: 0 };
    case 'pack':
      return { joint: J.body, width: 0.25, height: 0.29, at: [0, b.arms - 0.06, -0.085], up: 0, forth: 1 };
    case 'lantern':
      return b.wheels
        ? { joint: J.root, width: 0.16, height: 0.2, at: [-0.172, b.hip + 0.27, 0.15], up: 1, forth: 0 }
        : { joint: J.lamp, width: 0.17, height: 0.22, at: b.hand, up: 1, forth: 0 };
    case 'outfit':
      // clothes that do not bend with the body look wrong: the figure keeps its own
      return null;
  }
}

const rotate = (p: V3, [x, y, z, w]: Quat): V3 => {
  const t: V3 = [2 * (y * p[2] - z * p[1]), 2 * (z * p[0] - x * p[2]), 2 * (x * p[1] - y * p[0])];
  return [
    p[0] + w * t[0] + y * t[2] - z * t[1],
    p[1] + w * t[1] + z * t[0] - x * t[2],
    p[2] + w * t[2] + x * t[1] - y * t[0],
  ];
};
type Move = (p: V3, isNormal: boolean) => V3;
const through =
  ({ translation: t = [0, 0, 0], rotation: r = [0, 0, 0, 1], scale: s = [1, 1, 1] }: GlbNode, outer: Move): Move =>
  (p, isNormal) => {
    const turned = rotate(
      isNormal ? [p[0] / s[0], p[1] / s[1], p[2] / s[2]] : [p[0] * s[0], p[1] * s[1], p[2] * s[2]],
      r,
    );
    return outer(isNormal ? turned : [turned[0] + t[0], turned[1] + t[1], turned[2] + t[2]], isNormal);
  };
function mapped(values: Float32Array, move: (p: V3) => V3): Float32Array {
  const out = new Float32Array(values.length);
  for (let i = 0; i < values.length; i += 3) out.set(move([values[i]!, values[i + 1]!, values[i + 2]!]), i);
  return out;
}
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** All meshes of a document at their place, without skeleton. */
function flat(doc: GlbDocument): MeshPart[] {
  const parts: MeshPart[] = [];
  const walk = (index: number, outer: Move): void => {
    const node = doc.nodes[index]!;
    const here = through(node, outer);
    if (node.mesh !== undefined) {
      // a skinned mesh already is where it stands at rest
      const move: Move = node.skin === undefined ? here : (p) => p;
      for (const { joints: _joints, weights: _weights, targets: _targets, ...part } of doc.meshes[node.mesh]!.parts) {
        parts.push({
          ...part,
          positions: mapped(part.positions, (p) => move(p, false)),
          ...(part.normals ? { normals: mapped(part.normals, (p) => unit(move(p, true))) } : {}),
        });
      }
    }
    for (const child of node.children ?? []) walk(child, here);
  };
  for (const root of doc.roots) walk(root, (p) => p);
  return parts;
}

/** null = this model cannot be worn. */
export function fitted(doc: GlbDocument, b: Build, slot: Worn): GlbDocument | null {
  const ours = new Set(skeletonOf(b).map((joint) => joint.name));
  const skinned = doc.nodes.filter((node) => node.skin !== undefined);
  if (
    skinned.length > 0 &&
    skinned.every((node) => doc.skins[node.skin!]!.joints.every((joint) => ours.has(doc.nodes[joint]!.name)))
  )
    return doc;

  const seat = seatOf(b, slot);
  const parts = seat && flat(doc);
  if (!parts || parts.length === 0) return null;
  const low: V3 = [Infinity, Infinity, Infinity];
  const high: V3 = [-Infinity, -Infinity, -Infinity];
  for (const { positions } of parts) {
    positions.forEach((value, i) => {
      low[i % 3] = Math.min(low[i % 3]!, value);
      high[i % 3] = Math.max(high[i % 3]!, value);
    });
  }
  const scale = Math.min(seat.width / Math.max(1e-6, high[0] - low[0]), seat.height / Math.max(1e-6, high[1] - low[1]));
  const point = (axis: 0 | 1 | 2, side: number): number =>
    (low[axis]! + high[axis]!) / 2 + ((high[axis]! - low[axis]!) / 2) * side;
  const origin: V3 = [point(0, 0), point(1, seat.up), point(2, seat.forth)];
  const { name, at } = skeletonOf(b)[seat.joint]!;
  return {
    ...doc,
    nodes: [{ name }, { name: slot, mesh: 0, skin: 0 }],
    roots: [0, 1],
    meshes: [
      {
        name: slot,
        parts: parts.map((part) => {
          const count = part.positions.length / 3;
          const weights = new Uint8Array(count * 4);
          for (let i = 0; i < count; i++) weights[i * 4] = 255;
          return {
            ...part,
            positions: mapped(
              part.positions,
              (p) => [0, 1, 2].map((k) => (p[k]! - origin[k]!) * scale + seat.at[k]!) as V3,
            ),
            joints: new Uint8Array(count * 4),
            weights,
          };
        }),
      },
    ],
    skins: [
      {
        name: slot,
        joints: [0],
        inverseBind: Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -at[0], -at[1], -at[2], 1),
      },
    ],
    animations: [],
  };
}
