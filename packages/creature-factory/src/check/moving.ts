import type { Assembly, Piece } from '../assemble.ts';
import type { Feature } from '../bake/face.ts';
import { applyPoint, type Frame, lerp, type Vec3 } from '../geometry/math.ts';
import type { Patch } from '../geometry/patch.ts';
import { portraitOf } from '../look/portrait.ts';
import { type Nature, perform } from '../rig/perform.ts';
import { carry, lowestOn, skinOf } from '../rig/reach.ts';
import type { SampledClip } from '../rig/sample.ts';
import { buildSkeleton, type Skeleton, weightsOf } from '../rig/skeleton.ts';
import { FRAMES_PER_SECOND } from '../rig/timing.ts';
import { covers } from './face.ts';
import { partOf } from './parts.ts';
import { type Problem, percent, warning } from './problem.ts';

/** Deeper than this below the ground one sees it. */
const DEEP = 0.05;
/** A hand in front of the face is only worth a word when it hides so much more than there is hidden anyway. */
const MORE = 0.1;

/** What nobody sees in the resting figure: who gets below the ground in a movement, and whose hand covers the face in the album. */
export function moving(assembly: Assembly, features: readonly Feature[], nature: Nature): Problem[] {
  const skeleton = buildSkeleton(assembly);
  if (!nature.alive && !skeleton.joints.some(({ bone }) => bone.move)) return [];
  const clips = perform(assembly, skeleton, nature);
  return [...sinking(assembly, skeleton, clips), ...inTheAlbum(assembly, skeleton, clips, features)];
}

/** The movements themselves keep everybody above the ground, see `rig/ground.ts`. This says when one of them does not. */
export function sinking(assembly: Assembly, skeleton: Skeleton, clips: Record<string, SampledClip>): Problem[] {
  const skin = skinOf(assembly, skeleton);
  const deepest = new Map<string, { deep: number; clips: Set<string> }>();
  for (const [name, { poses }] of Object.entries(clips)) {
    for (const pose of poses) {
      const frames = carry(skeleton, pose);
      skeleton.joints.forEach(({ bone }, joint) => {
        const low = bone.name === 'ground' ? undefined : lowestOn(skin, joint, frames);
        const deep = low ? assembly.ground - low[1] : 0;
        if (deep <= DEEP) return;
        const part = partOf(assembly, bone.name);
        const known = deepest.get(part) ?? { deep: 0, clips: new Set() };
        known.clips.add(name);
        deepest.set(part, { ...known, deep: Math.max(deep, known.deep) });
      });
    }
  }
  return [...deepest].map(([part, { deep, clips: its }]) =>
    warning(`"${part}" gets ${deep.toFixed(2)} below the ground in ${[...its].join(', ')}`),
  );
}

const moved = (patch: Patch, place: (point: Vec3, row: number) => Vec3): Patch => {
  const copy = patch.clone();
  let i = 0;
  return copy.eachPoint((x, y, z, out) => {
    [out[0], out[1], out[2]] = place([x, y, z], Math.floor(i++ / copy.columns));
  });
};

/** Every piece where its joints have carried it. */
function carried(pieces: readonly Piece[], { spine }: Assembly, skeleton: Skeleton, frames: readonly Frame[]): Piece[] {
  return pieces.map((piece) => {
    const weights = weightsOf(piece, skeleton, spine);
    const patch = moved(piece.patch, (point, row) => {
      const [a, , b, second] = weights(point[1], piece.patch.vs[row]);
      const [here, there] = [applyPoint(frames[a], ...point), applyPoint(frames[b], ...point)];
      return here.map((v, axis) => lerp(v, there[axis], second / 255)) as Vec3;
    });
    return { ...piece, patch };
  });
}

function inTheAlbum(
  assembly: Assembly,
  skeleton: Skeleton,
  clips: Record<string, SampledClip>,
  features: readonly Feature[],
): Problem[] {
  const { clip, at, yaw } = portraitOf(assembly.look);
  const poses = clips[clip]?.poses;
  if (!poses) return [];
  const frames = carry(skeleton, poses[Math.min(poses.length - 1, Math.round(at * FRAMES_PER_SECOND))]);
  const solid = assembly.pieces.filter((p) => p.finish.alpha === undefined);
  const resting = covers(solid, features, yaw);
  const now = covers(
    carried(solid, assembly, skeleton, frames),
    features.map((f) => {
      const frame = frames[skeleton.indexOf(f.host.bone ?? 'head')];
      return { ...f, patch: moved(f.patch, (point) => applyPoint(frame, ...point)) };
    }),
    yaw,
  );
  return now.flatMap((cover, i) => {
    if (!cover || cover.share < (resting[i]?.share ?? 0) + MORE) return [];
    return [warning(`in the album "${cover.by}" covers ${percent(cover.share)} of the ${cover.role}`)];
  });
}
