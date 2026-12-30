/**
 * Paints streets with their names, parks, water and houses into one picture, a little larger than the window through which it is seen. Whoever pushes the map
 * moves this picture and nothing else, so it glides on every phone, however many houses a town has.
 */
import type { LatLng, StreetName, Vec2 } from '@game/core';
import type { SkCanvas, SkImage, SkPaint, SkPath } from '@shopify/react-native-skia';
import { FontHinting, PaintStyle, Skia, StrokeCap, StrokeJoin } from '@shopify/react-native-skia';
import { colours } from '../../ui/index.ts';
import type { Area, Box, Bunch, CutSquare } from './cells.ts';
import { lying } from './cells.ts';
import type { Letters } from './letters.ts';
import { readLetters } from './letters.ts';
import type { Mark, MarkKind } from './marks.ts';
import { APART, MARK_R, MARKS, withRoom } from './marks.ts';
import { mayFit, PATHS_FROM, WORD, wordsWithRoom } from './names.ts';
import type { Frame, Size } from './placing.ts';

/** Felt and paper. Quiet, but dark enough for the white streets: somebody looks for the own one here, perhaps without glasses. */
export const GROUND = '#f3e4c5';
const COLOURS = {
  park: '#c4dc9c',
  parkEdge: '#9dbf77',
  water: '#98cbe4',
  waterEdge: '#6eb0d1',
  house: '#e0c69b',
  houseEdge: '#bf9b66',
  path: '#cdb07c',
  street: '#ffffff',
  streetEdge: '#c6a877',
  major: '#ffd37d',
  majorEdge: '#c48d35',
} as const;

/** Fewer points per metre than this: a house is a dot, and a thousand streets with their edges are only grey. */
const HOUSES_FROM = 0.2;
const WIDE_STREETS_FROM = 0.09;
const HOUSE_EDGES_FROM = 0.3;
/** Pixels. A tablet gets a picture that is a little softer before a phone runs out of memory. */
const MOST_PIXELS = 8_000_000;
/** Painting makes a pause after so many milliseconds, so that the slider and everything else that lives beside it goes on. */
const SLICE_MS = 8;
/** Points. The middle of a long word may lie so far outside of the picture. */
const BEYOND = 140;

export interface Sheet extends Frame {
  /** Where the flat ground touches the Earth, on which everything lies. */
  ground: LatLng;
  /** Pixels per point of this screen. */
  density: number;
  /** How much larger than usual somebody has the letters of this phone. */
  letters: number;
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
  const paths = new Map<Bunch | MarkKind, SkPath>();
  let reading: Promise<Letters | null> | null = null;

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

  /** Drawn in points, with y down: the same size on every map. */
  function drawMarks(canvas: SkCanvas, marks: readonly Mark[]): void {
    const [white, sign] = [fill('#ffffff'), line('#ffffff', 1.5)];
    for (const { k, x, y } of marks) {
      const { colour, sign: lines } = MARKS[k];
      const face = fill(colour);
      canvas.drawCircle(x, y, MARK_R + 1.5, white);
      canvas.drawCircle(x, y, MARK_R, face);
      face.dispose();
      const path = paths.get(k) ?? Skia.Path.MakeFromSVGString(lines);
      if (!path) continue;
      paths.set(k, path);
      canvas.save();
      canvas.translate(x, y);
      canvas.drawPath(path, sign);
      canvas.restore();
    }
    white.dispose();
    sign.dispose();
  }

  /** Turned as the streets are, on a rim of paper, so that every word can be read over houses and over water. */
  function* drawNames(
    canvas: SkCanvas,
    names: readonly StreetName[],
    signs: readonly Mark[],
    { face, advance }: Letters,
    size: number,
    { width, height }: Size,
  ): Generator<void> {
    const font = Skia.Font(face, size);
    font.setSubpixel(true);
    font.setHinting(FontHinting.None);
    const [rim, ink] = [line(colours.paper, 3 * (size / WORD.size)), fill(colours.inkSoft)];
    try {
      // a word beyond the edge has kept its place free from the others, so that they stay where they are when somebody pushes the map
      const words = (yield* wordsWithRoom(names, signs, size, advance)).filter(
        ({ x, y, long }) => x > -long && y > -long && x < width + long && y < height + long,
      );
      yield;
      for (const [i, { t, x, y, a, long }] of words.entries()) {
        canvas.save();
        canvas.translate(x, y);
        canvas.rotate(-a, 0, 0);
        // the middle of a capital letter lies on the street
        for (const paint of [rim, ink]) canvas.drawText(t, -long, size * 0.35, paint, font);
        canvas.restore();
        if (i % 6 === 5) yield;
      }
    } finally {
      for (const one of [rim, ink, font]) one.dispose();
    }
  }

  /** Stops after every piece: whoever walks through it decides when it goes on. */
  function* draw(
    canvas: SkCanvas,
    squares: readonly CutSquare[],
    sheet: Sheet,
    letters: Letters | null,
  ): Generator<void> {
    const { ground, middle, scale, width, height } = sheet;
    const placed = squares.map((square) => ({ square, at: lying(square, ground) }));
    const [halfWidth, halfHeight] = [width / 2 / scale, height / 2 / scale];

    /** One colour goes over all squares before the next one starts: otherwise the border between two of them would be drawn. */
    function* layer(
      bunches: (square: CutSquare) => readonly Bunch[],
      paint: SkPaint,
      closed: boolean,
    ): Generator<void> {
      const reach = paint.getStrokeWidth();
      try {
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
          for (const bunch of bunches(square)) {
            if (!meets(bunch.box, seen)) continue;
            canvas.drawPath(pathOf(bunch, closed), paint);
            yield;
          }
          canvas.restore();
        }
      } finally {
        paint.dispose();
      }
    }
    /** At least so many points, and as wide as in reality from there on. */
    const wide = (points: number, metres: number): number => Math.max(points / scale, metres);
    function* area(of: (square: CutSquare) => Area, colour: string, edge: string): Generator<void> {
      yield* layer((square) => of(square).edges, line(edge, 3 / scale), true);
      // the thin line in the colour of the area closes the gap, as thin as a hair, between two squares
      yield* layer((square) => of(square).edges, line(colour, 1 / scale), true);
      yield* layer((square) => of(square).filled, fill(colour), true);
    }

    canvas.drawColor(Skia.Color(GROUND));
    canvas.save();
    canvas.translate(width / 2, height / 2);
    canvas.scale(scale, -scale);
    canvas.translate(-middle.x, -middle.y);

    yield* area(({ parks }) => parks, COLOURS.park, COLOURS.parkEdge);
    yield* area(({ water }) => water, COLOURS.water, COLOURS.waterEdge);
    if (scale >= PATHS_FROM) yield* layer(({ roads }) => roads.path, line(COLOURS.path, wide(1, 2.5)), false);
    const [street, major] = [wide(scale >= WIDE_STREETS_FROM ? 1.7 : 1, 7), wide(3.2, 12)];
    if (scale >= WIDE_STREETS_FROM)
      yield* layer(({ roads }) => roads.street, line(COLOURS.streetEdge, street + 1.4 / scale), false);
    yield* layer(({ roads }) => roads.major, line(COLOURS.majorEdge, major + 1.6 / scale), false);
    yield* layer(({ roads }) => roads.street, line(COLOURS.street, street), false);
    yield* layer(({ roads }) => roads.major, line(COLOURS.major, major), false);
    if (scale >= HOUSES_FROM) {
      if (scale >= HOUSE_EDGES_FROM) yield* layer(({ houses }) => houses, line(COLOURS.houseEdge, 1.6 / scale), true);
      yield* layer(({ houses }) => houses, fill(COLOURS.house), true);
    }
    canvas.restore();

    const inPoints = <T extends Vec2>(things: readonly T[], at: (typeof placed)[number]['at'], beyond: number): T[] =>
      things.flatMap((thing) => {
        const x = width / 2 + (at.x + thing.x * at.stretch - middle.x) * scale;
        const y = height / 2 - (at.y + thing.y - middle.y) * scale;
        return x > -beyond && y > -beyond && x < width + beyond && y < height + beyond ? [{ ...thing, x, y }] : [];
      });
    // also those just beyond the edge: otherwise one of two neighbours would come and go with every movement
    const signs = withRoom(
      placed.flatMap(({ square, at }) => inPoints(square.marks, at, APART)),
      scale,
    );
    drawMarks(canvas, signs);
    if (!letters) return;
    yield;
    const size = WORD.size * Math.min(WORD.grow, Math.max(1, sheet.letters));
    const names: StreetName[] = [];
    for (const { square, at } of placed) {
      const seen = square.names.filter((name) => mayFit(name, scale, size));
      for (const name of inPoints(seen, at, BEYOND)) names.push({ ...name, l: name.l * scale });
      yield;
    }
    yield* drawNames(canvas, names, signs, letters, size, sheet);
  }

  let newest = 0;
  return {
    /** null = somebody wanted another picture meanwhile, or this phone could not do it. */
    async paint(squares: readonly CutSquare[], sheet: Sheet): Promise<SkImage | null> {
      const mine = ++newest;
      const { width, height } = sheet;
      const density = Math.min(sheet.density, Math.sqrt(MOST_PIXELS / (width * height)));
      const surface = Skia.Surface.Make(Math.ceil(width * density), Math.ceil(height * density));
      if (!surface) return null;
      try {
        reading ??= readLetters();
        const letters = await reading;
        if (mine !== newest) return null;
        const canvas = surface.getCanvas();
        canvas.scale(density, density);
        let since = performance.now();
        for (const _ of draw(canvas, squares, sheet, letters)) {
          if (performance.now() - since < SLICE_MS) continue;
          await new Promise((done) => setTimeout(done, 0));
          if (mine !== newest) return null;
          since = performance.now();
        }
        surface.flush();
        return surface.makeImageSnapshot();
      } finally {
        surface.dispose();
      }
    },
    /** Nobody looks at the map any more. The next picture begins from nothing. */
    forget(): void {
      newest++;
      for (const path of paths.values()) path.dispose();
      paths.clear();
      void reading?.then((letters) => letters?.face.dispose());
      reading = null;
    },
  };
}
export type Painter = ReturnType<typeof createPainter>;
