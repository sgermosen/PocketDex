import type { Piece } from '../assemble.ts';
import { clamp, smooth } from '../geometry/math.ts';
import type { ColorSpec } from '../look/types.ts';
import { type ColorLookup, css, mix, type Rgb, shade } from '../paint/color.ts';
import { paintLayers } from '../paint/patterns.ts';
import { type Canvas2d, Pen } from '../paint/pen.ts';
import { reliefs } from '../paint/relief.ts';
import { type Airbrush, spray, touches } from './airbrush.ts';
import { makeCanvas } from './image.ts';
import { PADDING, type Packing, type Placed, pack } from './packing.ts';

/**
 * One texture for the whole creature. Plain parts share a few pixels of their colour, airbrushed and banded
 * parts get a narrow strip, painted and knitted ones a picture of their own. The same layout is used by the
 * metallic-roughness, the normal and the glow texture.
 */
interface Cell {
  kind: 'plain' | 'strip' | 'picture';
  w: number;
  h: number;
  piece: Piece;
  girth: number;
  length: number;
  /** Soft paint that lies on this part. */
  sprays: Airbrush[];
  /** Flat parts show the same picture on both sides, unless the front has a blush: then there are two pictures. */
  split: boolean;
  /** Flat parts may have an edge in another colour: a narrow strip beside the picture. */
  edge: boolean;
}

/** Rows of a flat part that take their pixels from another place than the front. */
export interface Zone {
  from: number;
  area: 'front' | 'edge' | 'back';
}
const FRONT: Zone[] = [{ from: 0, area: 'front' }];

export interface Skin {
  color: Canvas2d;
  /** Roughness in green, metal in blue; a quarter of the size. */
  surface: Canvas2d;
  relief?: Canvas2d;
  glow?: Canvas2d;
  /** Texture coordinates of a point of a piece, glTF convention (v grows downwards). */
  uv(piece: Piece, column: number, row: number, area?: Zone['area']): [number, number];
  zones(piece: Piece): readonly Zone[];
  /** How much smaller than wanted the pictures are. */
  scale: number;
}

const PIXELS_PER_UNIT = 230;
/** Enough for a soft blush on an otherwise plain part. */
const SPRAYED_PIXELS_PER_UNIT = 112;
const STRIP = 64;
const SURFACE_SHARE = 4;
const EDGE = 8;

const isFade = (c: ColorSpec): c is [string, string, number?, number?] => Array.isArray(c);

/** Colour along a part: one tone or an airbrushed fade, crossed by crisp rings. */
export function colourAlong(piece: Piece, color: ColorLookup): (t: number) => Rgb {
  const c = piece.spec.c ?? 'a';
  const bands = (piece.spec.bands ?? []).map(([from, to, k]) => ({ from, to, c: color(k) }));
  // the shade at the top is added to the vertices, which can only darken
  const lift = (piece.finish.inner ?? 0) * 0.16;
  const tone = (ref: string): Rgb => (lift ? shade(color(ref), lift) : color(ref));
  let base: (t: number) => Rgb;
  if (isFade(c)) {
    const [low, high, from = 0, to = 1] = c;
    base = (t) => mix(tone(low), tone(high), smooth(from, to, t));
  } else base = () => tone(c);
  return (t) => bands.find((b) => t >= b.from && t <= b.to)?.c ?? base(t);
}

const roughnessOf = (p: Piece): number => clamp(p.spec.rough ?? p.finish.rough);
const glowOf = (p: Piece): number => clamp(p.spec.glow ?? p.finish.glow ?? 0);
const hasRelief = (p: Piece): boolean => !!p.finish.relief && (p.spec.relief ?? 1) > 0;

/** Two parts with the same key look the same and share their pixels. */
function keyOf(p: Piece): string {
  const { c, bands, side, paint, relief } = p.spec;
  const surface = [roughnessOf(p), p.finish.metal ?? 0, glowOf(p), p.spec.glowAt, hasRelief(p) && p.finish.relief];
  const own = paint || hasRelief(p) ? { ...p.spec, id: 0, on: 0, at: 0, rot: 0, bone: 0, move: 0 } : 0;
  return JSON.stringify([c ?? 'a', bands, side, relief, surface, own]);
}

function cellOf(piece: Piece, sprays: Airbrush[]): Cell {
  const { spec, patch } = piece;
  const drawn = spec.paint || hasRelief(piece);
  const edge = spec.side !== undefined && patch.edge !== undefined;
  const extra = edge ? EDGE + PADDING * 2 : 0;
  if (!drawn && !sprays.length) {
    const strip = isFade(spec.c ?? 'a') || spec.bands || spec.glowAt;
    const h = strip ? STRIP : 8;
    return { kind: strip ? 'strip' : 'plain', w: 8 + extra, h, piece, girth: 1, length: 1, sprays, split: false, edge };
  }
  const { girth, length } = patch.size();
  const density = (spec.density ?? 1) * (drawn ? PIXELS_PER_UNIT : SPRAYED_PIXELS_PER_UNIT);
  const fit = (size: number, most: number) => clamp(Math.round(size * density), 40, most);
  const split = sprays.length > 0 && patch.backFrom !== undefined;
  const w = fit(girth, 720);
  const width = (split ? w * 2 + PADDING * 2 : w) + extra;
  return { kind: 'picture', w: width, h: fit(length, 560), piece, girth, length, sprays, split, edge };
}

/** The part of a place that holds the front (or only) picture, the one of the back or the colour of the edge. */
function areaOf(cell: Cell, at: Placed, area: Zone['area'] = 'front'): Placed {
  if (area === 'edge' && cell.edge) return { x: at.x + at.w - EDGE, y: at.y, w: EDGE, h: at.h };
  const wide = cell.edge ? at.w - EDGE - PADDING * 2 : at.w;
  if (!cell.split) return { ...at, w: wide };
  const w = Math.floor(wide / 2) - PADDING;
  return { x: area === 'back' ? at.x + wide - w : at.x, y: at.y, w, h: at.h };
}

function paintArea(ctx: Canvas2d, cell: Cell, at: Placed, color: ColorLookup): void {
  const { piece } = cell;
  const tone = colourAlong(piece, color);
  ctx.save();
  ctx.beginPath();
  ctx.rect(at.x - PADDING, at.y - PADDING, at.w + PADDING * 2, at.h + PADDING * 2);
  ctx.clip();
  ctx.translate(at.x, at.y);
  const fades = isFade(piece.spec.c ?? 'a') || piece.spec.bands;
  if (fades) {
    for (let y = -PADDING; y < at.h + PADDING; y++) {
      ctx.fillStyle = css(tone(clamp(1 - (y + 0.5) / at.h)));
      ctx.fillRect(-PADDING, y, at.w + PADDING * 2, 1);
    }
  } else {
    ctx.fillStyle = css(tone(0));
    ctx.fillRect(-PADDING, -PADDING, at.w + PADDING * 2, at.h + PADDING * 2);
  }
  if (cell.kind === 'picture') {
    paintLayers(new Pen(ctx, at.w, at.h, cell.girth, cell.length, color), undefined, piece.spec.paint ?? []);
  }
  ctx.restore();
}

function paintCell(ctx: Canvas2d, cell: Cell, at: Placed, color: ColorLookup): void {
  const front = areaOf(cell, at);
  paintArea(ctx, cell, front, color);
  if (cell.split) paintArea(ctx, cell, areaOf(cell, at, 'back'), color);
  if (cell.edge && cell.piece.spec.side) {
    const { x, y, w, h } = areaOf(cell, at, 'edge');
    ctx.fillStyle = css(color(cell.piece.spec.side));
    ctx.fillRect(x - PADDING, y - PADDING, w + PADDING * 2, h + PADDING * 2);
  }
  for (const brush of cell.sprays) spray(ctx, front, cell.piece.patch, brush);
}

const RELIEF_HEIGHT = 0.016;
/** The valleys painted into the colours carry the sharpness, so the normals need only half the pixels. */
const RELIEF_SHARE = 2;
/** Averaging over larger pixels flattens the slopes; this brings them back. */
const RELIEF_BOOST = 1.5;

/** Knit, cloth, wood: tilts the normals and darkens the valleys. */
function carve(color: Canvas2d, normals: Canvas2d, cell: Cell, at: Placed): void {
  const { piece, girth, length } = cell;
  if (!piece.finish.relief) return;
  const [name, density, depth] = piece.finish.relief;
  const strength = depth * (piece.spec.relief ?? 1);
  const height = reliefs()[name];
  const acrossTiles = piece.patch.planar ? girth * density : Math.max(1, Math.round(girth * density));
  const alongTiles = length * density;
  const [x0, y0] = [at.x - PADDING, at.y - PADDING];
  const [w, h] = [at.w + PADDING * 2, at.h + PADDING * 2];
  const at2d = (x: number, y: number) =>
    height(((x - PADDING) / at.w) * acrossTiles, (1 - (y - PADDING) / at.h) * alongTiles);
  const paint = color.getImageData(x0, y0, w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const cavity = 1 + (0.66 + 0.42 * at2d(x + 0.5, y + 0.5) - 1) * Math.min(1, strength * 1.1);
      const k = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) paint.data[k + c] *= cavity;
    }
  }
  color.putImageData(paint, x0, y0);

  const step = RELIEF_SHARE;
  const [columns, rows] = [w / step, h / step];
  const tilt = normals.createImageData(columns, rows);
  const slope = (strength * RELIEF_HEIGHT * RELIEF_BOOST) / step;
  const kx = (slope * at.w) / girth;
  const ky = (slope * at.h) / length;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const [px, py] = [(x + 0.5) * step, (y + 0.5) * step];
      const nx = -(at2d(px + step / 2, py) - at2d(px - step / 2, py)) * kx;
      const ny = (at2d(px, py + step / 2) - at2d(px, py - step / 2)) * ky;
      const l = Math.hypot(nx, ny, 1);
      const k = (y * columns + x) * 4;
      tilt.data[k] = (nx / l) * 127.5 + 127.5;
      // the engine of the app reads green downwards, unlike other glTF viewers
      tilt.data[k + 1] = 127.5 - (ny / l) * 127.5;
      tilt.data[k + 2] = 127.5 / l + 127.5;
      tilt.data[k + 3] = 255;
    }
  }
  normals.putImageData(tilt, x0 / step, y0 / step);
}

function surfaceCells(ctx: Canvas2d, cells: readonly Cell[], packing: Packing, value: (p: Piece, t: number) => string) {
  cells.forEach((cell, i) => {
    const at = packing.places[i];
    const varies = cell.piece.spec.glowAt;
    const rows = varies ? at.h : 1;
    for (let k = 0; k < rows; k++) {
      ctx.fillStyle = value(cell.piece, 1 - (k + 0.5) / rows);
      const top = k === 0 ? -PADDING : (at.h * k) / rows;
      const bottom = k === rows - 1 ? at.h + PADDING : (at.h * (k + 1)) / rows;
      ctx.fillRect(at.x - PADDING, at.y + top, at.w + PADDING * 2, bottom - top);
    }
  });
}

export function bakeSkin(
  pieces: readonly Piece[],
  color: ColorLookup,
  largest: readonly [width: number, height: number],
  brushes: readonly Airbrush[] = [],
): Skin {
  const cells: Cell[] = [];
  const cellIndex = new Map<Piece, number>();
  const known = new Map<string, number>();
  for (const [i, piece] of pieces.entries()) {
    const sprays = brushes.filter((brush) => touches(piece, brush));
    const key = sprays.length ? `sprayed ${i}` : keyOf(piece);
    let index = known.get(key);
    if (index === undefined) {
      index = cells.length;
      known.set(key, index);
      cells.push(cellOf(piece, sprays));
    }
    cellIndex.set(piece, index);
  }
  const packing = pack(cells, largest);
  const { width, height, places } = packing;

  const canvas = makeCanvas(width, height);
  // a coat of the main colour below everything keeps small far away textures from bleeding grey
  canvas.fillStyle = css(colourAlong(pieces[0], color)(0.5));
  canvas.fillRect(0, 0, width, height);
  cells.forEach((cell, i) => paintCell(canvas, cell, places[i], color));

  let relief: Canvas2d | undefined;
  if (cells.some((c) => c.kind === 'picture' && hasRelief(c.piece))) {
    relief = makeCanvas(width / RELIEF_SHARE, height / RELIEF_SHARE);
    relief.fillStyle = 'rgb(128,128,255)';
    relief.fillRect(0, 0, width, height);
    for (const [i, cell] of cells.entries()) {
      if (cell.kind !== 'picture' || !hasRelief(cell.piece)) continue;
      for (const area of cell.split ? (['front', 'back'] as const) : (['front'] as const)) {
        carve(canvas, relief, cell, areaOf(cell, places[i], area));
      }
    }
  }

  const small = (value: (p: Piece, t: number) => string, ground: string): Canvas2d => {
    const ctx = makeCanvas(Math.max(16, width / SURFACE_SHARE), Math.max(16, height / SURFACE_SHARE));
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, height);
    ctx.scale(ctx.canvas.width / width, ctx.canvas.height / height);
    surfaceCells(ctx, cells, packing, value);
    return ctx;
  };
  const byte = (v: number) => Math.round(clamp(v) * 255);
  const surface = small((p) => `rgb(255,${byte(roughnessOf(p))},${byte(p.finish.metal ?? 0)})`, 'rgb(255,128,0)');
  const glow = pieces.some((p) => glowOf(p) > 0)
    ? small((p, t) => {
        const { glowAt } = p.spec;
        const k = glowOf(p) * (glowAt ? smooth(glowAt[0], glowAt[1], t) : 1);
        return css(mix([0, 0, 0], colourAlong(p, color)(t), k));
      }, '#000')
    : undefined;

  return {
    color: canvas,
    surface,
    relief,
    glow,
    scale: packing.scale,
    zones(piece) {
      const { split, edge } = cells[cellIndex.get(piece) as number];
      const { backFrom, edge: rim } = piece.patch;
      if (edge && rim) return [...FRONT, { from: rim[0], area: 'edge' }, { from: rim[1], area: 'back' }];
      return split && backFrom ? [...FRONT, { from: backFrom, area: 'back' }] : FRONT;
    },
    uv(piece, column, row, area) {
      const index = cellIndex.get(piece) as number;
      const cell = cells[index];
      const at = areaOf(cell, places[index], area);
      const { patch, spec } = piece;
      const k = row * patch.columns + column;
      const u = patch.uvs[k * 2];
      const v = patch.uvs[k * 2 + 1];
      let x: number;
      let y: number;
      if (cell.kind === 'picture' && area !== 'edge') {
        x = at.x + 0.5 + u * (at.w - 1);
        y = at.y + 0.5 + (1 - v) * (at.h - 1);
      } else {
        // a tiny but real spread, because the engine derives tangents from it
        const depth = patch.vs[row];
        x = at.x + at.w / 2 + (patch.us[column] - 0.5) * 2;
        if (cell.kind === 'plain' || area === 'edge') y = at.y + at.h / 2 - (depth - 0.5) * 2;
        else {
          const t = spec.bands ? depth : v;
          // rows are doubled at a ring: each keeps to its own side of the border
          const nudge = !spec.bands ? 0 : depth === patch.vs[row + 1] ? 0.8 : depth === patch.vs[row - 1] ? -0.8 : 0;
          y = clamp(at.y + (1 - t) * at.h + nudge, at.y + 0.5, at.y + at.h - 0.5);
        }
      }
      return [x / width, y / height];
    },
  };
}
