import { TRIANGLES_OF_A_FACE } from './budget.ts';
import { deform } from './geometry/deform.ts';
import {
  add,
  applyDirection,
  applyPoint,
  cross,
  dot,
  type Frame,
  frameFromUp,
  IDENTITY,
  length,
  lerp,
  makeFrame,
  mirrorOf,
  multiplyFrames,
  normalize,
  randomFrom,
  subtract,
  type Vec3,
} from './geometry/math.ts';
import type { Patch } from './geometry/patch.ts';
import { buildShape } from './geometry/shapes.ts';
import { raycast, type SocketPlace, type SurfacePoint, socket, sticker } from './geometry/surface.ts';
import { Fit } from './kit/fit.ts';
import { buildKitPart } from './kit/index.ts';
import { SOCKETS } from './look/sockets.ts';
import type { ColorSpec, FaceSpec, Look, Move, PartSpec } from './look/types.ts';
import { type Finish, finishOf } from './paint/finishes.ts';

/** One surface with its colours, its finish and the bone it rides on. */
export interface Piece {
  name: string;
  patch: Patch;
  spec: PartSpec;
  finish: Finish;
  bone?: string;
  /** Height at which the piece is attached: decides how it follows the bending body. */
  y: number;
  /** Not attached to a skin: must touch something by itself. */
  free: boolean;
  /** Floats on purpose. */
  loose: boolean;
  soft: boolean;
  chain?: string[];
  /** The piece this one is a mirror image of. */
  twin?: Piece;
  /** Name for messages: kit part or group. */
  group?: string;
}

export interface Bone {
  name: string;
  parent: string | null;
  pivot: Vec3;
  /** Axes of the part in creature space; moves turn around them. */
  axes: Vec3[];
  /** Kit part or id: "arm", "ear", "tail"... */
  kind: string;
  move?: Move | Move[];
  cheer?: number[];
  droop?: number[];
  link?: number;
  links?: number;
  mirrored?: boolean;
  /** Height that decides whether a part without a parent hangs from the body or the head. */
  follow?: number;
}

interface StickerOptions {
  w: number;
  h: number;
  yaw?: number;
  pitch?: number;
  roll?: number;
  lift?: number;
  dome?: number;
  res?: number;
  hug?: number;
}

export interface Sticker {
  patch: Patch;
  host: Piece;
}

const AXES: Vec3[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const STANDING = /foot|boot|paw|hoof|leg/i;

const middleOf = (patches: readonly Patch[]): number => {
  const boxes = patches.map((p) => p.bounds());
  return (Math.min(...boxes.map((b) => b[1])) + Math.max(...boxes.map((b) => b[4]))) / 2;
};

/**
 * Turns the recipe tree into flat lists: pieces and bones. All geometry is in creature space, unposed;
 * poses and motion only ever move bones.
 */
export class Assembly {
  readonly look: Look;
  readonly quality: number;
  readonly pieces: Piece[] = [];
  readonly bones: Bone[] = [];
  readonly byId = new Map<string, Piece[]>();
  /** Heights between which the body bends from `body` to `head`. */
  spine: [number, number] = [0, 1];
  /** Highest and lowest point of the resting creature. What lies below somebody who hovers does not count. */
  top = 1;
  base = 0;
  #fit?: Fit;

  constructor(look: Look, quality = 1) {
    this.look = look;
    this.quality = quality;
    this.#bone({ name: 'root', parent: null, pivot: [0, 0, 0], kind: 'root' });
    this.#bone({ name: 'body', parent: 'root', pivot: [0, 0, 0], kind: 'body' });
    this.#bone({ name: 'head', parent: 'body', pivot: [0, 0.8, 0], kind: 'head' });
    for (const spec of look.parts) this.#node(spec, IDENTITY);
    this.#bend();
    if (look.life?.float) this.#hover();
  }

  /** Measures of the figure as far as it is built. */
  get fit(): Fit {
    this.#fit ??= new Fit(this.look, this.byId, this.pieces);
    return this.#fit;
  }

  /** Measures for one of several faces. */
  fitOf(face: FaceSpec): Fit {
    return new Fit({ ...this.look, face }, this.byId, this.pieces);
  }

  /**
   * Height of the ground under it: 0, as it was drawn, or lower for whatever reaches deeper. Whoever hovers is at least `life.float` above
   * the ground.
   */
  get ground(): number {
    return Math.min(0, this.base - (this.look.life?.float ?? 0));
  }

  get triangles(): number {
    return this.pieces.reduce((sum, p) => sum + p.patch.triangles, 0);
  }

  /** All pieces of a part; a mirrored part may be named without its side. */
  piecesOf(id: string): Piece[] {
    const list = this.byId.get(id) ?? ['R', 'L'].flatMap((side) => this.byId.get(id + side) ?? []);
    if (!list.length) throw new Error(`There is no part called "${id}"`);
    return list;
  }

  patchesOf(id: string): Patch[] {
    return this.piecesOf(id).map((p) => p.patch);
  }

  #bone(bone: Omit<Bone, 'axes'> & { axes?: Vec3[] }): Bone {
    const made = { axes: AXES, ...bone };
    this.bones.push(made);
    return made;
  }

  /** Parts on the bone `ground` lie on the floor and never move: puddles, rugs, shadows, a stage. */
  #ground(): void {
    if (this.bones.some((b) => b.name === 'ground')) return;
    this.#bone({ name: 'ground', parent: null, pivot: [0, 0, 0], kind: 'ground' });
    this.bones[0].parent = 'ground';
  }

  /** The body bends softly between `body` and `head`; everything else follows by height. */
  #bend(): void {
    const body = this.byId.get('body') ?? this.pieces.slice(0, 1);
    const boxes = body.map((p) => p.patch.bounds());
    const low = Math.min(...boxes.map((b) => b[1]));
    const high = Math.max(...boxes.map((b) => b[4]));
    let [y0, y1] = this.look.spine ?? [lerp(low, high, 0.2), lerp(low, high, 0.72)];
    const { face } = this.look;
    if (face) {
      // the face is a stiff mask, so the skin below it must not bend
      const { y, mouthY, mouthSize } = this.fit.face;
      const chin = y + Math.min(0, mouthY) - (face.mouthSize ?? mouthSize) * 0.6;
      y1 = Math.max(low + 0.05, Math.min(y1, chin));
      y0 = Math.min(y0, y1 - Math.min(0.3, (y1 - low) * 0.8));
    }
    this.spine = [y0, y1];
    const all = this.pieces.map((p) => p.patch.bounds());
    this.top = Math.max(...all.map((b) => b[4]));
    this.base = Math.min(...all.map((b) => b[1]));
    this.bones[1].pivot = [0, Math.max(0, low), 0];
    this.bones[2].pivot = [0, (y0 + y1) / 2, 0];
    // parts without an explicit parent hang from the half of the spine they are attached to
    for (const bone of this.bones) {
      if (!bone.parent && bone.follow !== undefined) bone.parent = bone.follow > (y0 + y1) / 2 ? 'head' : 'body';
    }
  }

  /** Slippers, a puddle or a spot of light stay on the ground below. */
  #hover(): void {
    const onGround = (piece: Piece) => piece.bone === 'ground';
    this.base = Math.min(...this.pieces.filter((p) => !onGround(p)).map((p) => p.patch.bounds()[1]));
    const down = makeFrame([0, this.ground, 0]);
    for (const { patch } of this.pieces.filter(onGround)) patch.transform(down);
  }

  #place(spec: PartSpec, parent: Frame): Frame {
    const local = makeFrame(spec.at, spec.rot, spec.scale);
    if (!spec.on) return multiplyFrames(parent, local);
    const wanted = typeof spec.on === 'string' ? { at: spec.on } : spec.on;
    if (wanted.at && !SOCKETS[wanted.at]) throw new Error(`Unknown socket "${wanted.at}"`);
    const on = { ...(wanted.at ? SOCKETS[wanted.at] : {}), ...wanted };
    const hosts = this.patchesOf(on.p ?? 'body');
    const hit = on.uv ? hosts[0].at(on.uv[0], on.uv[1]) : socket(hosts, on as SocketPlace);
    const upright = on.upright ?? 0;
    const up = normalize(add([0, upright, 0], hit.normal, 1 - upright));
    const from = add(add(hit.point, up, -(on.sink ?? 0)), hit.normal, on.out ?? 0);
    return multiplyFrames(frameFromUp(up, from), local);
  }

  /** anchor: height of the skin a part is attached to; free parts use the middle of their own geometry. */
  #node(spec: PartSpec, parent: Frame, bone?: string, suffix = '', anchor?: number, kind = ''): void {
    if (spec.use) {
      const from = this.pieces.length;
      this.#node(buildKitPart(spec, this.fit), parent, bone, suffix, anchor, spec.use);
      for (const piece of this.pieces.slice(from)) piece.group ??= spec.use;
      return;
    }
    const name = spec.id ? spec.id + suffix : '';
    if (spec.mirror) {
      const pieces = this.pieces.length;
      const bones = this.bones.length;
      this.#node({ ...spec, mirror: false }, parent, bone, `${suffix}R`, anchor, kind);
      // a part on a socket belongs to the whole creature, every other one to the group it is in
      this.#reflect(pieces, bones, mirrorOf(spec.on ? IDENTITY : parent));
      return;
    }
    const frame = this.#place(spec, parent);
    const height = spec.on ? frame[10] : anchor;
    if (spec.bone === 'ground') this.#ground();
    let own = spec.bone ?? bone;
    const stands = own === 'root' && STANDING.test(`${kind} ${spec.id ?? ''}`);
    if (spec.move || spec.joint || spec.cheer || spec.droop || stands) {
      const at = spec.pivot ? multiplyFrames(frame, makeFrame(spec.pivot)) : frame;
      own = this.#bone({
        name: this.#freeName(name || `joint${this.bones.length}`),
        parent: own ?? null,
        pivot: [at[9], at[10], at[11]],
        axes: AXES.map((a) => normalize(applyDirection(frame, a[0], a[1], a[2]))),
        kind: stands ? 'foot' : kind || spec.id || '',
        move: spec.move,
        cheer: spec.cheer,
        droop: spec.droop,
        follow: own ? undefined : at[10],
      }).name;
    }
    if (spec.parts) {
      const from = this.pieces.length;
      for (const child of spec.parts) this.#node(child, frame, own, suffix, height, kind);
      const made = this.pieces.slice(from);
      for (const piece of made) {
        piece.group ??= name || undefined;
        piece.loose ||= spec.loose ?? false;
      }
      // the pieces of a freely placed group must not be torn between the lower and the upper half of the spine
      const loose = made.filter((p) => p.free);
      if (height === undefined && loose.length) {
        const y = middleOf(loose.map((p) => p.patch));
        for (const piece of loose) piece.y = y;
      }
      // a group can be a host under its own id
      if (name && !this.byId.has(name)) this.byId.set(name, made);
    }
    if (spec.shape === 'scatter') this.#scatter(spec, own, name);
    else if (spec.shape === 'row') this.#row(spec, own, name);
    else if (spec.shape) this.#piece(spec, frame, own, name, height, kind);
  }

  #freeName(name: string): string {
    if (!this.bones.some((b) => b.name === name)) return name;
    let k = 2;
    while (this.bones.some((b) => b.name === `${name}${k}`)) k++;
    return `${name}${k}`;
  }

  #piece(spec: PartSpec, frame: Frame, bone: string | undefined, name: string, anchor?: number, kind = ''): void {
    const cuts = spec.bands?.flatMap(([from, to]) => [from, to]);
    const patch = buildShape(cuts ? { ...spec, cuts } : spec, this.quality);
    deform(patch, spec.deform);
    patch.transform(frame).computeNormals();
    const piece: Piece = {
      name,
      patch,
      spec,
      finish: finishOf(spec.mat ?? this.look.mat ?? 'vinyl'),
      bone,
      y: anchor ?? middleOf([patch]),
      free: anchor === undefined,
      loose: spec.loose ?? false,
      soft: spec.soft ?? (name === 'body' && !bone),
    };
    if (spec.chain) this.#chain(piece, spec.chain, kind);
    this.#register(piece);
  }

  #register(piece: Piece): void {
    this.pieces.push(piece);
    this.#fit = undefined;
    if (!piece.name) return;
    const list = this.byId.get(piece.name);
    if (list) list.push(piece);
    else this.byId.set(piece.name, [piece]);
  }

  /** Splits a long part into joints with smooth weights along v. */
  #chain(piece: Piece, count: number, kind: string): void {
    const { patch, spec } = piece;
    const centre = (v: number): Vec3 => {
      let row = 0;
      while (row < patch.rows - 1 && patch.vs[row] < v) row++;
      const sum: Vec3 = [0, 0, 0];
      for (let i = 0; i < patch.columns - 1; i++) {
        for (let k = 0; k < 3; k++) sum[k] += patch.positions[(row * patch.columns + i) * 3 + k];
      }
      return sum.map((x) => x / (patch.columns - 1)) as Vec3;
    };
    const stem = piece.name || `chain${this.bones.length}`;
    let parent = piece.bone ?? null;
    piece.chain = [];
    for (let k = 0; k < count; k++) {
      const pivot = centre(k / count);
      const along = normalize(subtract(centre((k + 1) / count), pivot));
      const z = normalize(cross(Math.abs(along[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0], along));
      const name = this.#freeName(`${stem}_${k}`);
      this.#bone({
        name,
        parent,
        pivot,
        axes: [normalize(cross(along, z)), along, z],
        kind: kind || spec.id || 'chain',
        move: spec.wave ?? ['sway', 6, 0.5],
        link: k,
        links: count,
        follow: parent ? undefined : pivot[1],
      });
      piece.chain.push(name);
      parent = name;
    }
  }

  /** Copies everything built since the given marks to the other side of the mirror. */
  #reflect(firstPiece: number, firstBone: number, mirror: Frame): void {
    const other = (name: string) => (name.endsWith('R') ? `${name.slice(0, -1)}L` : `${name}L`);
    const made = this.bones.slice(firstBone).filter((b) => b.name !== 'ground');
    const names = new Map(made.map((b) => [b.name, this.#freeName(b.name.replace(/R(_\d+)?$|$/, 'L$1'))]));
    for (const b of made) {
      this.#bone({
        ...b,
        name: names.get(b.name) as string,
        parent: b.parent && (names.get(b.parent) ?? b.parent),
        pivot: applyPoint(mirror, ...b.pivot),
        axes: b.axes.map((axis) => applyDirection(mirror, ...axis)),
        mirrored: true,
      });
    }
    for (const piece of this.pieces.slice(firstPiece)) {
      this.#register({
        ...piece,
        name: piece.name && other(piece.name),
        patch: piece.patch.mirrored(mirror),
        twin: piece,
        bone: piece.bone && (names.get(piece.bone) ?? piece.bone),
        chain: piece.chain?.map((c) => names.get(c) as string),
      });
    }
  }

  /** Sprinkles, freckles, flowers: n copies of an item over the skin of a host. */
  #scatter(spec: PartSpec, bone: string | undefined, name: string): void {
    const s = spec as unknown as ScatterSpec;
    const host = this.patchesOf(s.host ?? 'body')[0];
    const random = randomFrom(s.seed ?? 7);
    const [u0, u1] = s.u ?? [0, 1];
    const [v0, v1] = s.v ?? [0.2, 0.8];
    for (let i = 0; i < s.n; i++) {
      const u = lerp(u0, u1, (i * 0.618034 + random() * 0.08) % 1);
      const v = lerp(v0, v1, (i + random() * 0.8) / s.n);
      const { point, normal } = host.at(u, v);
      const base = frameFromUp(normal, add(point, normal, -(s.sink ?? 0)));
      const turn = makeFrame([0, 0, 0], [0, random() * 360, 0], lerp(1, 0.75 + random() * 0.5, s.vary ?? 1));
      this.#copy(s, i, multiplyFrames(base, turn), bone, name, point[1]);
    }
  }

  /** Stitches, studs, beads: copies along a line drawn on the host skin, z axis along the line. */
  #row(spec: PartSpec, bone: string | undefined, name: string): void {
    const s = spec as unknown as RowSpec;
    const host = this.patchesOf(s.host ?? 'body')[0];
    const { path, n, closed = false } = s;
    const points = path.map(([u, v]) => host.at(u, v).point);
    const legs = closed ? path.length : path.length - 1;
    const starts = [0];
    for (let i = 0; i < legs; i++) {
      starts.push(starts[i] + length(subtract(points[(i + 1) % points.length], points[i])));
    }
    const at = (x: number): SurfacePoint => {
      const t = closed ? x - Math.floor(x) : Math.min(0.99999, Math.max(0, x));
      const wanted = t * starts[legs];
      let i = 0;
      while (i < legs - 1 && starts[i + 1] < wanted) i++;
      const f = (wanted - starts[i]) / (starts[i + 1] - starts[i] || 1);
      const [a, b] = [path[i], path[(i + 1) % path.length]];
      // from u 0.75 the short way to the first point at u 0 goes on over the seam, and not back through the whole ring
      const seam = i === path.length - 1 && host.wrapU ? Math.round(a[0] - b[0]) : 0;
      return host.at(lerp(a[0], b[0] + seam, f), lerp(a[1], b[1], f));
    };
    for (let i = 0; i < n; i++) {
      const t = closed ? i / n : (i + 0.5) / n;
      const { point, normal } = at(t);
      const along = subtract(at(t + 0.012).point, at(t - 0.012).point);
      const z = normalize(add(along, normal, -dot(along, normal)));
      const origin = add(point, normal, -(s.sink ?? 0));
      this.#copy(s, i, [...cross(normal, z), ...normal, ...z, ...origin], bone, name, point[1]);
    }
  }

  #copy(s: CopySpec, i: number, frame: Frame, bone: string | undefined, name: string, y: number): void {
    const c = s.cs ? s.cs[i % s.cs.length] : s.item.c;
    this.#piece({ ...s.item, c }, multiplyFrames(frame, makeFrame(s.item.at, s.item.rot)), bone, name, y);
  }

  /** Flat patch on the skin, seen from the front (or from yaw/pitch) at face coordinates x, y. */
  sticker(ids: readonly string[], x: number, y: number, options: StickerOptions): Sticker {
    const pieces = ids.flatMap((id) => this.piecesOf(id));
    const patches = pieces.map((p) => p.patch);
    const view = makeFrame([0, 0, 0], [-(options.pitch ?? 0), options.yaw ?? 0, 0]);
    const direction: Vec3 = [view[6], view[7], view[8]];
    const origin = add([view[0] * x, y, view[2] * x], direction, 6);
    const hit = raycast(patches, origin, [-direction[0], -direction[1], -direction[2]]) ?? {
      point: [x, y, 0],
      normal: direction,
      patch: patches[0],
    };
    const hug = options.hug ?? 0.72;
    const facing = normalize(add(direction.map((d) => d * (1 - hug)) as Vec3, hit.normal, hug));
    const patch = sticker(patches, { ...options, at: hit.point, direction: facing, up: [view[3], view[4], view[5]] });
    return { patch, host: pieces.find((p) => p.patch === hit.patch) ?? pieces[0] };
  }
}

interface CopySpec {
  item: PartSpec & { c?: ColorSpec };
  cs?: string[];
  host?: string;
  sink?: number;
  n: number;
}
interface ScatterSpec extends CopySpec {
  u?: number[];
  v?: number[];
  seed?: number;
  vary?: number;
}
interface RowSpec extends CopySpec {
  path: number[][];
  closed?: boolean;
}

/** Simple figures may be finer than normal. */
const RICH = 1.4;

/** What a body may cost: more for the few things that people stand in front of, less for each further face. */
export const trianglesFor = ({ detail = 1, faces = [] }: Look, usual: number): number =>
  Math.round(usual * Math.max(1, detail)) - TRIANGLES_OF_A_FACE * faces.length;

/**
 * Writers never count triangles: a busy design is simply built a little coarser until it fits. The search is
 * a handful of cheap geometry builds.
 */
export function assembleWithin(look: Look, wanted: number): Assembly {
  const budget = trianglesFor(look, wanted);
  let quality = Math.min(look.detail ?? RICH, RICH);
  let fits: Assembly | undefined;
  let over: Assembly | undefined;
  for (let i = 0; i < 6; i++) {
    const made = new Assembly(look, quality);
    if (made.triangles <= budget) fits = made;
    else over = made;
    if (fits && (!over || fits.triangles > budget * 0.95 || i > 3)) break;
    if (!fits) quality *= Math.min(0.97, (budget / made.triangles) ** 0.8);
    else if (over) {
      const share = (budget * 0.985 - fits.triangles) / (over.triangles - fits.triangles);
      quality = fits.quality + (over.quality - fits.quality) * share;
    }
  }
  return (fits ?? over) as Assembly;
}
