import type { Vec3 } from '../geometry/math.ts';

export interface AttachPoint {
  joint: string;
  at: Vec3;
}

/** Stored in asset.extras of the file and in the index of all assets. */
export interface ModelInfo {
  kind: 'creature' | 'prop' | 'avatar';
  id: string;
  /** Height in the world in metres; the file itself is one unit high. */
  height: number;
  /** In the units of the file. */
  bounds: { min: Vec3; max: Vec3 };
  /** Lengths of the clips in seconds; none for things that stand still. */
  clips: Record<string, number>;
  /** Where hats, things to hold and backpacks go, in the units of the file. */
  attach: Record<string, AttachPoint>;
  triangles: number;
  joints: number;
}
