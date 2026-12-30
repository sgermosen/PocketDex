/** Looks at 3D documents like a finger that comes from above: which heights does it touch at one point of the map? */
import type { Vec2 } from '@game/core';
import type { GlbDocument, MeshPart } from '@game/glb';

const CELL_M = 4;

/** Every triangle of the document. */
export const partsOf = (doc: GlbDocument): MeshPart[] => doc.meshes.flatMap((m) => m.parts);
export const trianglesOf = (doc: GlbDocument): number => partsOf(doc).reduce((sum, p) => sum + p.indices.length / 3, 0);

export class Surface {
  private readonly cells = new Map<string, number[][]>();

  /** Only triangles that look to the sky. */
  constructor(docs: readonly GlbDocument[]) {
    for (const part of docs.flatMap(partsOf)) {
      const { positions: p, indices } = part;
      for (let k = 0; k < indices.length; k += 3) {
        const t: number[] = [];
        // back to map axes: x east, y north, z up
        for (const i of [indices[k]!, indices[k + 1]!, indices[k + 2]!])
          t.push(p[i * 3]!, -p[i * 3 + 2]!, p[i * 3 + 1]!);
        if (areaOf(t) <= 1e-9) continue;
        const [x0, x1] = [Math.min(t[0]!, t[3]!, t[6]!), Math.max(t[0]!, t[3]!, t[6]!)];
        const [y0, y1] = [Math.min(t[1]!, t[4]!, t[7]!), Math.max(t[1]!, t[4]!, t[7]!)];
        for (let i = Math.floor(x0 / CELL_M); i * CELL_M <= x1; i++) {
          for (let j = Math.floor(y0 / CELL_M); j * CELL_M <= y1; j++) {
            const key = `${i},${j}`;
            const list = this.cells.get(key);
            if (list) list.push(t);
            else this.cells.set(key, [t]);
          }
        }
      }
    }
  }

  /** Heights of all triangles above and below this point, the highest first. */
  at({ x, y }: Vec2): number[] {
    const found: number[] = [];
    for (const t of this.cells.get(`${Math.floor(x / CELL_M)},${Math.floor(y / CELL_M)}`) ?? []) {
      const area = areaOf(t);
      const a = areaOf([x, y, 0, t[3]!, t[4]!, 0, t[6]!, t[7]!, 0]) / area;
      const b = areaOf([t[0]!, t[1]!, 0, x, y, 0, t[6]!, t[7]!, 0]) / area;
      const c = 1 - a - b;
      if (a >= -1e-6 && b >= -1e-6 && c >= -1e-6) found.push(a * t[2]! + b * t[5]! + c * t[8]!);
    }
    return found.sort((p, q) => q - p);
  }
}

type Place = readonly [number, number, number];
/** Positive when a, b and c lie around the eye like the hands of a clock that runs backwards. */
const around = (a: Place, b: Place, c: Place): number =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);

/**
 * Somebody looks from above the middle of the map to its edge: is something there, or only the sky? Radians, `down` from the horizon. As in the
 * engine a triangle has only one side.
 */
export function isAnythingAt(doc: GlbDocument, eye: { height: number; towards: number; down: number }): boolean {
  const [level, up] = [Math.cos(eye.down), -Math.sin(eye.down)];
  const ray: Place = [Math.cos(eye.towards) * level, up, -Math.sin(eye.towards) * level];
  return partsOf(doc).some(({ positions: p, indices }) => {
    const at = (i: number): Place => [p[i * 3]!, p[i * 3 + 1]! - eye.height, p[i * 3 + 2]!];
    for (let k = 0; k < indices.length; k += 3) {
      const [a, b, c] = [at(indices[k]!), at(indices[k + 1]!), at(indices[k + 2]!)];
      if (around(ray, a, b) < 0 && around(ray, b, c) < 0 && around(ray, c, a) < 0 && around(a, b, c) < 0) return true;
    }
    return false;
  });
}

/** Twice the area on the map, positive when the triangle looks up. */
const areaOf = (t: readonly number[]): number => (t[3]! - t[0]!) * (t[7]! - t[1]!) - (t[4]! - t[1]!) * (t[6]! - t[0]!);
