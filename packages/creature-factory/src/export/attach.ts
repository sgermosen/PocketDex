import type { Assembly, Piece } from '../assemble.ts';
import { boundsOf } from '../geometry/patch.ts';
import { raycast, socket } from '../geometry/surface.ts';
import { tipOf } from '../rig/greeting.ts';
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
  return arm && { joint: arm.name, at: tipOf(arm, pieces) };
}
