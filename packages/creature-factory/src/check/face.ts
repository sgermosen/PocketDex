import type { Piece } from '../assemble.ts';
import type { Feature } from '../bake/face.ts';
import { nameOf } from './parts.ts';
import { type Problem, percent, warning } from './problem.ts';
import { lookAt } from './raster.ts';

/** So much of a drawing may be behind something: a tuft of hair, the rim of a pair of glasses. */
const SEEN_ENOUGH = 0.14;

/** What lies in front of an eye or a mouth. */
export interface Cover {
  role: Feature['role'];
  by: string;
  share: number;
}

/** How much of each eye and mouth is behind something, from the angle of the picture in the album; nothing where a face is seen well enough. */
export function covers(solid: readonly Piece[], features: readonly Feature[], yaw: number): (Cover | undefined)[] {
  if (!features.length || !solid.length) return [];
  const patches = solid.map((p) => p.patch);
  const view = lookAt(patches, 260, yaw);
  patches.forEach((patch, i) => view.add(patch, i));
  return features.map(({ role, patch }) => {
    const { uvs } = patch;
    // the drawing fills the middle of its patch
    const inside = (i: number) => Math.abs(uvs[i * 2] - 0.5) < 0.34 && Math.abs(uvs[i * 2 + 1] - 0.5) < 0.34;
    let all = 0;
    const by = new Map<string, number>();
    view.scan(
      patch,
      (pixel, depth) => {
        all++;
        if (view.depth[pixel] < depth + 0.03) return;
        const name = nameOf(solid[view.nearest[pixel]]);
        by.set(name, (by.get(name) ?? 0) + 1);
      },
      inside,
    );
    const behind = [...by.values()].reduce((a, b) => a + b, 0);
    if (behind <= all * SEEN_ENOUGH) return undefined;
    const [most] = [...by].sort((a, b) => b[1] - a[1]);
    return { role, by: most[0], share: behind / all };
  });
}

/** Eyes behind a beard, mouths that hang over the edge of their head. */
export function faces(solid: readonly Piece[], features: readonly Feature[], yaw: number): Problem[] {
  return [
    ...covers(solid, features, yaw).flatMap((cover) =>
      cover ? [warning(`"${cover.by}" covers ${percent(cover.share)} of the ${cover.role}`)] : [],
    ),
    ...features.flatMap(overTheEdge),
  ];
}

function overTheEdge({ role, patch: { alpha, uvs } }: Feature): Problem[] {
  if (!alpha) return [];
  let [all, on] = [0, 0];
  alpha.forEach((a, i) => {
    if (Math.abs(uvs[i * 2] - 0.5) > 0.42 || Math.abs(uvs[i * 2 + 1] - 0.5) > 0.42) return;
    all++;
    on += a;
  });
  if (on >= all * 0.9) return [];
  return [
    warning(
      `the ${role} hangs over the edge of its host (${percent(on / all)} on the skin)`,
      ': smaller "gap" or "size"',
    ),
  ];
}
