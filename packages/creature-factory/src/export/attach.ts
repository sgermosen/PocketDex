import type { Assembly, Piece } from '../assemble.ts';
import type { Vec3 } from '../geometry/math.ts';
import { boundsOf } from '../geometry/patch.ts';
import { raycast, socket } from '../geometry/surface.ts';
import type { Skeleton } from '../rig/skeleton.ts';
import type { AttachPoint } from './info.ts';

/** Where the app puts hats, things to hold and backpacks. */
export function attachPoints(assembly: Assembly, skeleton: Skeleton): Record<string, AttachPoint> {
  const body = assembly.byId.get('body') ?? assembly.pieces.slice(0, 1);
  const patches = body.map((p) => p.patch);
  const all = assembly.pieces.filter((p) => p.finish.alpha === undefined).map((p) => p.patch);
  const { centre } = boundsOf(patches);
  const above = raycast(all, [centre[0], 9, centre[2]], [0, -1, 0]);
  const back = socket(patches, { az: 180, el: 8 }).point;
  return {
    head: { joint: 'head', at: above?.point ?? [centre[0], assembly.top, centre[2]] },
    hand: handOf(assembly.pieces, skeleton) ?? { joint: 'body', at: socket(patches, { az: 60, el: -5 }).point },
    back: { joint: 'body', at: back },
  };
}

function handOf(pieces: readonly Piece[], skeleton: Skeleton): AttachPoint | undefined {
  const arm = skeleton.joints.find((j) => j.bone.kind === 'arm' && !j.bone.mirrored)?.bone;
  if (!arm) return undefined;
  let far = 0;
  let at: Vec3 = arm.pivot;
  for (const { bone, patch } of pieces) {
    if (bone !== arm.name) continue;
    const p = patch.positions;
    for (let k = 0; k < p.length; k += 3) {
      const d = Math.hypot(p[k] - arm.pivot[0], p[k + 1] - arm.pivot[1], p[k + 2] - arm.pivot[2]);
      if (d > far) {
        far = d;
        at = [p[k], p[k + 1], p[k + 2]];
      }
    }
  }
  return { joint: arm.name, at };
}

