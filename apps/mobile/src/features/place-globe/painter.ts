/**
 * Paints streets, parks, water and houses into one picture, a little larger than the window through which it is seen. Whoever pushes the map
 * moves this picture and nothing else, so it glides on every phone, however many houses a town has.
 */

import type { LatLng, Vec2 } from '@game/core';
import type { SkCanvas, SkImage, SkPaint, SkPath } from '@shopify/react-native-skia';
import { PaintStyle, Skia, StrokeCap, StrokeJoin } from '@shopify/react-native-skia';
import type { Area, Box, Bunch, CutSquare } from './cells.ts';
import { lying } from './cells.ts';

/** Felt and paper, all of it quiet: the glass in the middle is what counts. */
export const GROUND = '#f7ebd2';
const COLOURS = {
  park: '#cfe0ab',
  parkEdge: '#b3cc8c',
  water: '#a8d3e6',
  waterEdge: '#86bfd8',
  house: '#e6cda6',
  houseEdge: '#c9a878',
  path: '#d9c094',
  street: '#fffdf7',
  streetEdge: '#d6bf97',
  major: '#ffdc93',
  majorEdge: '#cf9f4a',
} as const;

/** Fewer points per metre than this: a house is a dot, a footpath a scratch, and the edges of a thousand streets are only grey. */
const HOUSES_FROM = 0.1;
const PATHS_FROM = 0.12;
const STREET_EDGES_FROM = 0.09;
const HOUSE_EDGES_FROM = 0.3;
/** Pixels. A tablet gets a picture that is a little softer before a phone runs out of memory. */
const MOST_PIXELS = 8_000_000;

export interface Sheet {
  /** The flat ground on which everything lies, and the middle of the picture on it in metres. */
  ground: LatLng;
  middle: Vec2;
  /** Points per metre. */
  scale: number;
  /** Points. */
  width: number;
  height: number;
  /** Pixels per point of this screen. */
  density: number;
}

const line = (colour: string, width: number): SkPaint => {
  const paint = fill(colour);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setStrokeCap(StrokeCap.Round);
  paint.setStrokeJoin(StrokeJoin.Round);
  return paint;
};
const fill = (colour: string): SkPaint => {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(colour));
  return paint;
};

const meets = (a: Box, b: Box): boolean =>
  a.west <= b.east && a.east >= b.west && a.south <= b.north && a.north >= b.south;

export function createPainter() {
  /** Made when they are seen for the first time: nobody ever looks at most of them. */
  const paths = new Map<Bunch, SkPath>();

  function pathOf(bunch: Bunch, closed: boolean): SkPath {
    const known = paths.get(bunch);
    if (known) return known;
    const builder = Skia.PathBuilder.Make();
    for (const p of bunch.lines) {
      builder.moveTo(p[0]!, p[1]!);
      for (let i = 2; i < p.length; i += 2) builder.lineTo(p[i]!, p[i + 1]!);
      if (closed) builder.close();
    }
    const path = builder.build();
    builder.dispose();
    paths.set(bunch, path);
    return path;
  }

  function draw(canvas: SkCanvas, squares: readonly CutSquare[], sheet: Sheet): void {
    const { ground, middle, scale, width, height } = sheet;
    const placed = squares.map((square) => ({ square, at: lying(square, ground) }));
    const [halfWidth, halfHeight] = [width / 2 / scale, height / 2 / scale];

    /** One colour goes over all squares before the next one starts: otherwise the border between two of them would be drawn. */
    const layer = (bunches: (square: CutSquare) => readonly Bunch[], paint: SkPaint, closed: boolean): void => {
      const reach = paint.getStrokeWidth();
      for (const { square, at } of placed) {
        // what can be seen, in the metres of this square
        const seen: Box = {
          west: (middle.x - halfWidth - at.x) / at.stretch - reach,
          east: (middle.x + halfWidth - at.x) / at.stretch + reach,
          south: middle.y - halfHeight - at.y - reach,
          north: middle.y + halfHeight - at.y + reach,
        };
        canvas.save();
        canvas.translate(at.x, at.y);
        canvas.scale(at.stretch, 1);
        for (const bunch of bunches(square)) if (meets(bunch.box, seen)) canvas.drawPath(pathOf(bunch, closed), paint);
        canvas.restore();
      }
      paint.dispose();
    };
    /** At least so many points, and as wide as in reality from there on. */
    const wide = (points: number, metres: number): number => Math.max(points / scale, metres);
    const area = (of: (square: CutSquare) => Area, colour: string, edge: string): void => {
      layer((square) => of(square).edges, line(edge, 3 / scale), true);
      // the thin line in the colour of the area closes the gap, as thin as a hair, between two squares
      layer((square) => of(square).edges, line(colour, 1 / scale), true);
      layer((square) => of(square).filled, fill(colour), true);
    };

    canvas.drawColor(Skia.Color(GROUND));
    canvas.save();
    canvas.translate(width / 2, height / 2);
    canvas.scale(scale, -scale);
    canvas.translate(-middle.x, -middle.y);

    area(({ parks }) => parks, COLOURS.park, COLOURS.parkEdge);
    area(({ water }) => water, COLOURS.water, COLOURS.waterEdge);
    if (scale >= PATHS_FROM) layer(({ roads }) => roads.path, line(COLOURS.path, wide(1, 2.5)), false);
    const [street, major] = [wide(1.7, 7), wide(3.2, 12)];
    if (scale >= STREET_EDGES_FROM)
      layer(({ roads }) => roads.street, line(COLOURS.streetEdge, street + 1.4 / scale), false);
    layer(({ roads }) => roads.major, line(COLOURS.majorEdge, major + 1.6 / scale), false);
    layer(({ roads }) => roads.street, line(COLOURS.street, street), false);
    layer(({ roads }) => roads.major, line(COLOURS.major, major), false);
    if (scale >= HOUSES_FROM) {
      if (scale >= HOUSE_EDGES_FROM) layer(({ houses }) => houses, line(COLOURS.houseEdge, 1.6 / scale), true);
      layer(({ houses }) => houses, fill(COLOURS.house), true);
    }
    canvas.restore();
  }

  return {
    /** null = this phone could not do it. */
    paint(squares: readonly CutSquare[], sheet: Sheet): SkImage | null {
      const { width, height } = sheet;
      const density = Math.min(sheet.density, Math.sqrt(MOST_PIXELS / (width * height)));
      const surface = Skia.Surface.Make(Math.ceil(width * density), Math.ceil(height * density));
      if (!surface) return null;
      const canvas = surface.getCanvas();
      canvas.scale(density, density);
      draw(canvas, squares, sheet);
      surface.flush();
      const picture = surface.makeImageSnapshot();
      surface.dispose();
      return picture;
    },
    /** The map of this visit is over. */
    forget(): void {
      for (const path of paths.values()) path.dispose();
      paths.clear();
    },
  };
}
export type Painter = ReturnType<typeof createPainter>;
