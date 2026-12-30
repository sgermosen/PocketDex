import type { Assembly, Piece } from '../assemble.ts';
import { add, normalize, type Vec3 } from '../geometry/math.ts';
import type { Patch } from '../geometry/patch.ts';
import { raycast, sticker } from '../geometry/surface.ts';
import type { FaceSpec, Look, PartSpec, StickerSpec } from '../look/types.ts';
import type { ColorLookup, Rgb } from '../paint/color.ts';
import { chalkOn, css } from '../paint/color.ts';
import { drawEye, type EyeArt, type EyeFrame, type Side, socketOf } from '../paint/eyes.ts';
import { CHEEK, drawCheekMarks, drawMouth, type MouthArt } from '../paint/mouths.ts';
import { paintLayers } from '../paint/patterns.ts';
import { type Canvas2d, Pen } from '../paint/pen.ts';
import { type Airbrush, airbrush } from './airbrush.ts';
import { makeCanvas } from './image.ts';
import { PADDING, type Placed, pack } from './packing.ts';

/** Thin painted layers on the skin: the exchangeable faces and free stickers. */
export const EXPRESSIONS = ['open', 'blink', 'happy', 'sad', 'grumpy', 'asleep', 'wow', 'talk'] as const;
/** "wink" is only made for creatures whose trick needs it. */
export type Expression = (typeof EXPRESSIONS)[number] | 'wink';

/** A patch with its window on the sticker texture: [u0, v0, u1, v1], v grows downwards. */
export interface Decal {
  patch: Patch;
  host: Piece;
  window: number[];
}

/** Everything of all faces that rides on the same bone. */
export interface FaceGroup {
  bone: string;
  /** The pieces of every expression; positions are the same, only the windows differ. */
  expressions: Map<Expression, Decal[]>;
}

export interface FaceSheet {
  texture: Canvas2d;
  groups: FaceGroup[];
  /** Always visible: freckles and free stickers. */
  decals: Decal[];
  /** Soft paint for the skin: blush and the shade around the eyes. */
  brushes: Airbrush[];
}

const EYES_OF: Record<Expression, EyeFrame> = {
  open: 'open',
  blink: 'closed',
  happy: 'happy',
  sad: 'sad',
  grumpy: 'grumpy',
  asleep: 'closed',
  wow: 'wow',
  talk: 'open',
  wink: 'open',
};
const INK = '#33202c';
const GLOW = '#c98a5a';
const EYE_PIXELS = 148;
const MOUTH_PIXELS = 100;
/** A canvas without a page clips along whole pixels. Drawn this much larger and shrunk again, the white of an eye has a smooth edge. */
const FINER = 4;
/** Every expression has a mesh of its own, so these grids count eight times. */
const CELLS = { eye: 6, mouth: 4 };
/** Faces on hats, bags and small companions are small themselves. */
const CELLS_OF_SMALL_FACES = { eye: 4, mouth: 3 };
const MIRRORED: readonly EyeFrame[] = ['closed', 'happy'];

interface Job {
  w: number;
  h: number;
  draw(ctx: Canvas2d, w: number, h: number): void;
}

/** Collects pictures, packs them once at the end and hands out their windows. */
class Sheet {
  readonly #jobs: Job[] = [];
  readonly #known = new Map<string, number>();

  add(key: string, w: number, h: number, draw: Job['draw']): number {
    const known = this.#known.get(key);
    if (known !== undefined) return known;
    this.#jobs.push({ w, h, draw });
    this.#known.set(key, this.#jobs.length - 1);
    return this.#jobs.length - 1;
  }

  paint(largest: number): { texture: Canvas2d; window(job: number, flip?: boolean): number[] } {
    const { width, height, places } = pack(this.#jobs, [largest, largest]);
    const texture = makeCanvas(width, height);
    texture.imageSmoothingQuality = 'high';
    this.#jobs.forEach(({ draw }, i) => {
      const at = places[i];
      const [w, h] = [at.w + PADDING, at.h + PADDING];
      const large = makeCanvas(w * FINER, h * FINER);
      large.scale(FINER, FINER);
      large.translate(PADDING / 2, PADDING / 2);
      draw(large, at.w, at.h);
      texture.drawImage(large.canvas, at.x - PADDING / 2, at.y - PADDING / 2, w, h);
    });
    const window = (job: number, flip = false): number[] => {
      const at: Placed = places[job];
      const [left, right] = [at.x / width, (at.x + at.w) / width];
      return [flip ? right : left, at.y / height, flip ? left : right, (at.y + at.h) / height];
    };
    return { texture, window };
  }
}

/** The kind may stand alone, or with changes of its own. */
function eyeOf(face: FaceSpec, size: number) {
  return { kind: 'oval', size, ...(typeof face.eye === 'string' ? { kind: face.eye } : face.eye) };
}

const colourOf = ({ spec: { c = 'a' } }: Piece, color: ColorLookup): Rgb => color(Array.isArray(c) ? c[1] : c);

/** Brows of wool or wood stay the only ones, also in a mood. */
const hasBrows = (parts: readonly PartSpec[] = []): boolean =>
  parts.some((p) => p.use === 'brows' || hasBrows(p.parts));

/** One eye alone is the left or the right one of its head, or stands in the middle and is neither. Two of them with a face each are a pair. */
export function sideOfOne({ face, faces = [] }: Look, x: number, size: number, host: Piece): Side {
  const pair = [face, ...faces].filter((f) => f?.eyes === 1).length > 1;
  const [left, , , right] = host.patch.bounds();
  const aside = x - (left + right) / 2;
  if (!pair && Math.min(Math.abs(x), Math.abs(aside)) < size / 2) return 0;
  return (pair ? x : aside) < 0 ? -1 : 1;
}

/** The picture that an eye shows. Whoever always keeps one eye shut winks with the other one, and exactly one eye is shut in a wink. */
export function frameOf(name: Expression, side: Side, face: FaceSpec): EyeFrame {
  const winks = face.eyes === 1 || side === (face.wink ? -face.wink : 1);
  const shut = name === 'wink' ? winks : side === face.wink && EYES_OF[name] === 'open';
  return shut ? 'happy' : EYES_OF[name];
}

type Pending = { patch: Patch; host: Piece; job: number; flip?: boolean; role?: 'eye' | 'mouth' };

/** Eyes sit at x = +-gap/2 and are projected onto the skin, then lifted into shallow glass domes. */
function planFace(assembly: Assembly, face: FaceSpec, color: ColorLookup, sheet: Sheet, names: readonly Expression[]) {
  const ids = [face.on ?? 'body'].flat();
  const main = face === assembly.look.face;
  const cells = main ? CELLS : CELLS_OF_SMALL_FACES;
  const fit = main ? assembly.fit : assembly.fitOf(face);
  const { eyesApart } = fit;
  const eyeHosts = eyesApart ? ids.slice(0, 1) : ids;
  const skinHosts = eyesApart ? (ids.length > 1 ? ids.slice(1) : ['body']) : ids;
  const given = eyeOf(face, fit.face.size);
  const { size, dy = 0 } = given;
  const ink = color(given.ink ?? INK);
  const built = main && hasBrows(assembly.look.parts);
  const { x: middle, y: height, gap, mouthY, mouthSize: natural } = fit.face;
  const span = (size * 2) / 1.2; // the eye fills 60 % of its cell
  const turned = ((face.roll ?? 0) * Math.PI) / 180;
  const at = (hosts: string[], dx: number, dy: number, options: Parameters<Assembly['sticker']>[3]) => {
    const x = middle + dx * Math.cos(turned) - dy * Math.sin(turned);
    const y = height + dx * Math.sin(turned) + dy * Math.cos(turned);
    const roll = (options.roll ?? 0) + (face.roll ?? 0);
    return assembly.sticker(hosts, x, y, { yaw: face.yaw, pitch: face.pitch, ...options, roll });
  };

  const idle = face.mouth || 'smile';
  const mouths: Record<Expression, string> = {
    open: idle,
    blink: idle,
    happy: face.happy ?? 'open',
    sad: 'pout',
    grumpy: face.sad ?? 'frown',
    asleep: face.calm ?? 'tiny',
    wow: 'o',
    talk: idle === 'o' ? 'smile' : 'open',
    wink: 'smirk',
  };
  const alone = face.eyes === 1;
  const eyes = (alone ? [0] : [-1, 1]).map((place) => {
    const eye = at(eyeHosts, (place * gap) / 2, dy * place, {
      w: span * (place > 0 ? (given.odd ?? 1) : 1),
      h: span * (place > 0 ? (given.odd ?? 1) : 1),
      roll: (given.roll ?? 0) * place,
      dome: (given.dome ?? 0.16) * size,
      lift: 0.006,
      res: cells.eye,
      hug: given.hug,
    });
    const art: EyeArt = {
      kind: given.kind,
      shape: built ? { brow: false, ...given.shape } : given.shape,
      ink,
      glow: color(given.glow ?? GLOW),
      iris: given.iris ? color(given.iris) : undefined,
      skin: face.skin ? color(face.skin) : colourOf(eye.host, color),
      chalk: given.chalk ? color(given.chalk) : chalkOn(colourOf(eye.host, color), ink),
    };
    return { ...eye, art, side: alone ? sideOfOne(assembly.look, middle, size, eye.host) : (place as Side) };
  });
  const mouthSize = face.mouthSize ?? natural;
  const mouth =
    face.mouth === false
      ? undefined
      : at(skinHosts, face.mouthX ?? 0, mouthY, {
          w: mouthSize * 2,
          h: mouthSize * 2,
          roll: face.mouthRoll ?? 0,
          lift: 0.007,
          res: cells.mouth,
          hug: 0.9,
        });
  const lips: MouthArt = {
    ink,
    chalk: mouth && chalkOn(colourOf(mouth.host, color), ink),
    tongue: color(face.tongue ?? '#f0838c'),
    line: face.line,
  };
  const faces = new Map(
    names.map((name) => {
      const parts: Pending[] = eyes.map(({ side, patch, host, art }) => {
        const frame = frameOf(name, side, face);
        // strokes without highlights are painted once and mirrored
        const shared = side !== 0 && MIRRORED.includes(frame);
        const drawn = shared ? 1 : side;
        // eyes that look the same share their picture
        const job = sheet.add(`eye ${frame} ${drawn} ${JSON.stringify(art)}`, EYE_PIXELS, EYE_PIXELS, (c, w, h) =>
          drawEye(c, w, h, frame, drawn, art),
        );
        return { patch, host, job, flip: shared && side < 0, role: 'eye' };
      });
      if (mouth) {
        const job = sheet.add(`mouth ${mouths[name]} ${JSON.stringify(lips)}`, MOUTH_PIXELS, MOUTH_PIXELS, (c, w, h) =>
          drawMouth(c, w, h, mouths[name], lips),
        );
        parts.push({ ...mouth, job, role: 'mouth' });
      }
      return [name, parts] as const;
    }),
  );

  const hosts = [...new Set([...eyeHosts, ...skinHosts])].flatMap((id) => assembly.piecesOf(id));
  const brushes = eyes.flatMap(({ patch, art }) => {
    const socket = socketOf(art);
    if (!socket) return [];
    const { rx, ry, color: shadow, stops } = socket;
    return [airbrush(patch, { hosts, rx: (rx * span) / 2, ry: (ry * span) / 2, color: shadow, stops })];
  });
  const marks: Pending[] = [];
  if (face.blush !== false) {
    const tint = color(face.blush ?? '#ff9d92');
    const kind = face.blushKind ?? 'soft';
    const cheek = face.blushSize ?? (eyesApart ? mouthSize : size * 0.62);
    const x = face.blushX ?? (eyesApart ? mouthSize * 2.1 : gap / 2 + size * 0.72);
    const low = face.blushY ?? (eyesApart ? mouthY : -size * 0.62);
    const [w, h] = [cheek * 2.3, cheek * 1.6];
    for (const side of [-1, 1]) {
      const place = at(skinHosts, side * x, low, { w, h, lift: 0.004, res: 5, hug: 0.8 });
      brushes.push(airbrush(place.patch, { hosts, rx: w / 2, ry: h / 2, color: tint, stops: CHEEK }));
      if (kind === 'soft') continue;
      const job = sheet.add(`cheek ${kind} ${tint}`, 64, 48, (c, width, height) =>
        drawCheekMarks(c, width, height, tint, kind),
      );
      marks.push({ ...place, job, flip: side < 0 });
    }
  }
  return { faces, marks, brushes };
}

function planSticker(assembly: Assembly, s: StickerSpec, color: ColorLookup, sheet: Sheet, index: number): Pending {
  const [w, h] = s.size;
  const place = assembly.sticker([s.on ?? 'body'], s.at[0], s.at[1], {
    w,
    h,
    yaw: s.yaw,
    pitch: s.pitch,
    roll: s.roll,
    lift: s.lift ?? 0.005,
    res: s.res ?? 8,
    hug: s.hug,
  });
  const pixels = (size: number) => Math.min(360, Math.max(48, Math.round(size * 230)));
  const job = sheet.add(`sticker ${index}`, pixels(w), pixels(h), (c, width, height) => {
    if (s.c) {
      c.fillStyle = css(color(s.c));
      c.fillRect(-8, -8, width + 16, height + 16);
    }
    paintLayers(new Pen(c, width, height, w, h, color), undefined, s.paint);
  });
  return { ...place, job };
}

/** Two crisp strokes that show where glass is: its real reflections are as faint as the glass itself. */
function drawShine(c: Canvas2d, w: number, h: number): void {
  c.strokeStyle = 'rgba(255,255,255,0.92)';
  c.lineCap = 'round';
  const arc = (from: number, to: number, width: number) => {
    c.lineWidth = w * width;
    c.beginPath();
    c.ellipse(w * 0.98, h * 0.98, w * 0.82, h * 0.82, 0, from, to);
    c.stroke();
  };
  arc(Math.PI * 1.09, Math.PI * 1.3, 0.13);
  arc(Math.PI * 1.385, Math.PI * 1.41, 0.13);
}

/** Highlights sit where the studio lamp would be: above, to the left. */
function planShine(glass: readonly Piece[], sheet: Sheet): Pending[] {
  return glass.flatMap((host) => {
    const box = host.patch.bounds();
    const half = [0, 1, 2].map((k) => (box[k + 3] - box[k]) / 2);
    const size = Math.min(half[0], half[1]) * 0.62;
    if (size < 0.04) return [];
    const middle: Vec3 = [box[0] + half[0], box[1] + half[1], box[2] + half[2]];
    const flat = half[2] < Math.min(half[0], half[1]) * 0.35;
    const direction = normalize(flat ? [-0.2, 0.2, 1] : [-0.5, 0.5, 0.72]);
    const from = flat ? add(middle, [-half[0] * 0.34, half[1] * 0.34, 0]) : middle;
    const at = raycast([host.patch], add(from, direction, 6), [-direction[0], -direction[1], -direction[2]]);
    if (!at) return [];
    const patch = sticker([host.patch], { at: at.point, direction: at.normal, w: size, h: size, lift: 0.004, res: 5 });
    return [{ patch, host, job: sheet.add('shine', 72, 72, drawShine) }];
  });
}

/** An eye or a mouth, and the part on which it lies. */
export interface Feature {
  role: 'eye' | 'mouth';
  patch: Patch;
  host: Piece;
}

/** Where eyes and mouths lie and where the skin is sprayed around them, without painting anything: for the checker. */
export function planFaces(assembly: Assembly, color: ColorLookup): { features: Feature[]; brushes: Airbrush[] } {
  const { face, faces = [] } = assembly.look;
  const plans = [...(face ? [face] : []), ...faces].map((f) => planFace(assembly, f, color, new Sheet(), ['open']));
  return {
    features: plans.flatMap((plan) =>
      (plan.faces.get('open') ?? []).flatMap(({ role, patch, host }) => (role ? [{ role, patch, host }] : [])),
    ),
    brushes: plans.flatMap((plan) => plan.brushes),
  };
}

export function bakeFace(
  assembly: Assembly,
  color: ColorLookup,
  largest: number,
  names: readonly Expression[] = EXPRESSIONS,
): FaceSheet | null {
  const { face, faces: more = [], stickers = [] } = assembly.look;
  const glass = assembly.pieces.filter((p) => p.finish.alpha !== undefined);
  if (!face && !stickers.length && !glass.length) return null;
  const sheet = new Sheet();
  const plans = [...(face ? [face] : []), ...more].map((f) => planFace(assembly, f, color, sheet, names));
  const always = [
    ...plans.flatMap((plan) => plan.marks),
    ...stickers.map((s, i) => planSticker(assembly, s, color, sheet, i)),
    ...planShine(glass, sheet),
  ];
  const { texture, window } = sheet.paint(largest);
  const finished = ({ patch, host, job, flip }: Pending): Decal => ({ patch, host, window: window(job, flip) });
  const groups = new Map<string, FaceGroup>();
  for (const plan of plans) {
    for (const [name, parts] of plan.faces) {
      for (const part of parts) {
        const bone = part.host.bone ?? 'head';
        const group = groups.get(bone) ?? { bone, expressions: new Map() };
        groups.set(bone, group);
        group.expressions.set(name, [...(group.expressions.get(name) ?? []), finished(part)]);
      }
    }
  }
  return {
    texture,
    groups: [...groups.values()],
    brushes: plans.flatMap((plan) => plan.brushes),
    decals: always.map(finished),
  };
}
