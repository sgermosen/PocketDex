import { add, clamp, lerp, type Vec3 } from '../geometry/math.ts';
import type { Patch } from '../geometry/patch.ts';
import { raycast } from '../geometry/surface.ts';
import type { Look, Socket } from '../look/types.ts';

/** The figure cut at a height. */
export interface Cut {
  /** Middle. */
  x: number;
  z: number;
  /** Half width and half depth. */
  w: number;
  d: number;
  front: number;
  back: number;
  /** How boxy it is seen from above: 2 = oval, 8 = almost a rectangle. */
  plan: number;
}

/** Eyes and mouth as the recipe has them, or where they suit the head best. */
export interface FaceMeasures {
  x: number;
  y: number;
  gap: number;
  size: number;
  /** Relative to the eyes. */
  mouthY: number;
  mouthSize: number;
  chin: number;
  w: number;
}

type Hosts = ReadonlyMap<string, readonly { patch: Patch }[]>;

const most = (cuts: readonly Cut[], of: (cut: Cut) => number): number => Math.max(...cuts.map(of));

/**
 * Measures the creature while it is being built, so that accessories fit any body without numbers in the
 * recipe. The figure is the part called `body` plus, for figures of two parts, the one called `torso`;
 * `body` is then the head.
 */
export class Fit {
  readonly look: Look;
  readonly head: Patch[];
  readonly figure: Patch[];
  /** Where arms, wings and tails grow. */
  readonly trunk: 'torso' | 'body';
  readonly faceSkin: Patch[];
  readonly #faceHost: string[];
  /** The right one of two parts that carry one eye each: stalks, bumps, headlights. */
  readonly #eyeball?: Patch;
  readonly #cuts = new Map<string, Cut | null>();

  constructor(look: Look, byId: Hosts, pieces: readonly { patch: Patch }[]) {
    const patches = (id: string) => byId.get(id)?.map((p) => p.patch);
    this.look = look;
    this.head = patches('body') ?? pieces.slice(0, 1).map((p) => p.patch);
    this.figure = [...this.head, ...(patches('torso') ?? [])];
    this.trunk = byId.has('torso') ? 'torso' : 'body';
    const wanted = [look.face?.on ?? 'body'].flat();
    this.#eyeball = byId.has(wanted[0]) ? undefined : patches(`${wanted[0]}R`)?.at(-1);
    this.#faceHost = wanted.filter((id) => byId.has(id));
    this.faceSkin = this.#faceHost.length ? this.#faceHost.flatMap((id) => patches(id) ?? []) : this.head;
  }

  /** Every eye sits on a part of its own. */
  get eyesApart(): boolean {
    return this.#eyeball !== undefined;
  }

  #range(patches: readonly Patch[]): [number, number] {
    if (!patches.length) throw new Error('Write the body before the parts it wears');
    const boxes = patches.map((p) => p.bounds());
    return [Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[4]))];
  }

  get bottom(): number {
    return this.#range(this.figure)[0];
  }

  get top(): number {
    return this.#range(this.head)[1];
  }

  /** null above and below the figure. */
  cut(y: number, patches: readonly Patch[] = this.figure): Cut | null {
    const key = `${y.toFixed(3)} ${patches === this.figure}`;
    let cut = this.#cuts.get(key);
    if (cut === undefined) {
      cut = crossSection(patches, y);
      this.#cuts.set(key, cut);
    }
    return cut;
  }

  /** Like cut, but takes the nearest height at which there is a figure. */
  section(y: number, patches: readonly Patch[] = this.figure): Cut {
    const [low, high] = this.#range(patches);
    for (let k = 0; k <= 10; k++) {
      const found = this.cut(lerp(clamp(y, low, high), (low + high) / 2, k / 10), patches);
      if (found) return found;
    }
    return { x: 0, z: 0, w: 0.5, d: 0.5, front: 0.5, back: -0.5, plan: 2 };
  }

  /** Eyes and mouth as the recipe has them, or where they suit the head best. */
  get face(): FaceMeasures {
    const f = this.look.face;
    const [low, high] = this.#range(this.faceSkin);
    const given = typeof f?.eye === 'object' ? f.eye.size : undefined;
    if (this.#eyeball) {
      const [x0, y0, , x1, y1] = this.#eyeball.bounds();
      const y = f?.y ?? (y0 + y1) / 2;
      const mouthY = f?.mouthY ?? lerp(low, high, 0.5) - y;
      const { w } = this.section(y + mouthY, this.faceSkin);
      const size = given ?? Math.min(x1 - x0, y1 - y0) * 0.42;
      return {
        x: f?.x ?? 0,
        y,
        gap: f?.gap ?? x0 + x1,
        size,
        mouthY,
        mouthSize: 0.05 + 0.2 * w,
        chin: y + mouthY - 0.07,
        w,
      };
    }
    const y = f?.y ?? lerp(low, high, 0.53);
    const { w } = this.section(y, this.faceSkin);
    const size = given ?? 0.04 + 0.3 * w;
    const mouthY = f?.mouthY ?? -size * 0.62;
    const chin = y + (f?.mouth === false ? -size * 0.9 : mouthY - 0.07);
    return { x: f?.x ?? 0, y, gap: f?.gap ?? 0.84 * w, size, mouthY, mouthSize: size * 0.65, chin, w };
  }

  /** The lowest part of the figure, just above things of a given height that stand on the floor. */
  stance(height: number): Cut {
    return this.section(Math.max(height, this.bottom + 0.09));
  }

  /** Height of the waist between a head and a torso, or undefined for a body of one piece. */
  get waist(): number | undefined {
    let narrow = Infinity;
    let wide = 0;
    let at: number | undefined;
    for (let y = this.face.chin; y > this.bottom + 0.05; y -= 0.02) {
      const w = this.cut(y)?.w ?? 0;
      if (w < narrow) {
        narrow = w;
        at = y;
      } else if (w > narrow * 1.06 && narrow < wide * 0.94) return at;
      wide = Math.max(wide, w);
    }
    return undefined;
  }

  /** Where scarves, bows and bells hang: the waist, or just below the mouth. */
  get neck(): number {
    return this.waist ?? Math.max(this.bottom + 0.1, this.face.chin - 0.06);
  }

  /** A ring of thickness r that hugs the figure at a height, also in the groove between head and torso. */
  around(y: number, r: number): { at: Vec3; R: [number, number]; plan: number; front: number; back: number } {
    const cuts = [-0.7, 0, 0.7].map((k) => this.section(y + k * r));
    const right = most(cuts, (c) => c.x + c.w);
    const left = -most(cuts, (c) => c.w - c.x);
    const front = most(cuts, (c) => c.front);
    const back = -most(cuts, (c) => -c.back);
    const plan = most(cuts, (c) => c.plan);
    const loose = plan > 2.5 ? r * 0.2 : -r * 0.2; // corners would cut through a tight ring
    return {
      at: [(left + right) / 2, y, (front + back) / 2],
      R: [(right - left) / 2 + loose, (front - back) / 2 + loose],
      plan,
      front,
      back,
    };
  }

  /** Height at which the head is as wide as a hat opening of radius r; hats stay high on pointed heads. */
  seat(r: number): number {
    const { top } = this;
    for (let y = top - 0.01; y > top - r * 0.6; y -= 0.01) {
      const c = this.cut(y, this.head);
      if (c && (c.w + c.d) / 2 >= r * 0.98) return y;
    }
    return top - r * 0.6;
  }

  /** How round the top of the head is: 0 = a table top, 1 = a ball, more = a point. */
  get dome(): number {
    return (this.top - this.seat(this.hatSize)) / this.hatSize / 0.28;
  }

  /** Radius that suits a hat, cap or crown. */
  get hatSize(): number {
    return 0.52 * this.section(lerp(this.#range(this.head)[0], this.top, 0.6), this.head).w;
  }

  /** Depth (z) of the skin seen from the front, or undefined beside the figure. */
  front(x: number, y: number, patches: readonly Patch[] = this.figure): number | undefined {
    return raycast(patches, [x, y, 6], [0, 0, -1])?.point[2];
  }

  /** Height of the underside of the figure above a place on the floor, or undefined beside the figure. */
  under(x: number, z: number): number | undefined {
    return raycast(this.figure, [x, -6, z], [0, 1, 0])?.point[1];
  }

  /** Distance from a point inside the head to its skin, in the plane that faces the viewer; 0 = right, 90 = up. */
  reach(from: readonly number[], degrees: number): number {
    const a = (degrees * Math.PI) / 180;
    const out = [Math.cos(a), Math.sin(a), 0];
    const hit = raycast(this.head, add(from, out, 4), [-out[0], -out[1], 0]);
    return hit ? 4 - hit.distance : 0;
  }

  /** Radius of a ball around a point that holds the head above a height. */
  enclose([x, y, z]: readonly number[], above: number): number {
    let far = 0;
    for (const { positions: p } of this.head) {
      for (let k = 0; k < p.length; k += 3) {
        if (p[k + 1] >= above) far = Math.max(far, Math.hypot(p[k] - x, p[k + 1] - y, p[k + 2] - z));
      }
    }
    return far;
  }

  /**
   * Cloth that hangs from a height: how far it must move away from its starting point to clear what is below,
   * as a list from top to hem. side: 1 in front, -1 behind the figure. Cloth never swings back under a belly.
   */
  drape(x: number, y: number, len: number, side: 1 | -1): number[] {
    const depth = (at: number): number => {
      const z = raycast(this.figure, [x, at, 6 * side], [0, 0, -side])?.point[2];
      return z === undefined ? -Infinity : z * side;
    };
    const start = depth(y);
    let far = 0;
    return Array.from({ length: 7 }, (_, i) => {
      far = Math.max(far, depth(y - (len * i) / 6) - start);
      return Number.isFinite(far) ? far : 0;
    });
  }

  /** Socket on the part that carries the face, dy above or below the eyes. */
  onFace(dy: number): Socket {
    const [low, high] = this.#range(this.faceSkin);
    return { p: this.#faceHost[0] ?? 'body', az: 0, y: clamp((this.face.y + dy - low) / (high - low)) };
  }
}

/** Points where the grid lines of the patches pass a height, summed up as an outline seen from above. */
function crossSection(patches: readonly Patch[], y: number): Cut | null {
  const points: number[] = [];
  for (const { positions: p, columns, rows } of patches) {
    const visit = (a: number, b: number): void => {
      const ya = p[a * 3 + 1] - y;
      const yb = p[b * 3 + 1] - y;
      if (ya * yb > 0 || ya === yb) return;
      const t = ya / (ya - yb);
      points.push(lerp(p[a * 3], p[b * 3], t), lerp(p[a * 3 + 2], p[b * 3 + 2], t));
    };
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) {
        const k = j * columns + i;
        if (j < rows - 1) visit(k, k + columns);
        if (i < columns - 1) visit(k, k + 1);
      }
    }
  }
  if (points.length < 6) return null;
  let [left, right, back, front] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let k = 0; k < points.length; k += 2) {
    left = Math.min(left, points[k]);
    right = Math.max(right, points[k]);
    back = Math.min(back, points[k + 1]);
    front = Math.max(front, points[k + 1]);
  }
  const [x, z, w, d] = [(left + right) / 2, (back + front) / 2, (right - left) / 2, (front - back) / 2];
  let corner = 0;
  for (let k = 0; k < points.length; k += 2) {
    corner = Math.max(corner, Math.min(Math.abs(points[k] - x) / w, Math.abs(points[k + 1] - z) / d));
  }
  const plan = clamp(-Math.LN2 / Math.log(clamp(corner, 0.5, 0.97)), 2, 8);
  return { x, z, w, d, front, back, plan };
}
