/**
 * The ground of the flat globe: land with its pattern, parks, water, streets, houses and trees, painted once as cut felt into a picture that is a
 * little larger than the screen. Walking only moves this picture. It is made from the family's own map and lives in the memory alone.
 */
import type { RealmTheme } from '@game/core';
import type { FlatLook, FlatPiece, FlatTree, GlobeMap } from '@game/globe';
import { FLAT_M, flatGroves, flatLook, flatPieces, flatThreads, flatTrees } from '@game/globe';
import type { SkCanvas, SkImage, SkPaint, SkPath } from '@shopify/react-native-skia';
import { ClipOp, Skia } from '@shopify/react-native-skia';
import { PixelRatio } from 'react-native';
import { createStore } from 'zustand/vanilla';
import { fill, line, paintSlowly, pathOf, retire } from '../../fx/painting.ts';
import { alpha, mix, shadow } from '../../ui/theme/colour-math.ts';
import type { Frame } from './flat.ts';
import { cut, stillFits } from './flat.ts';

/** Pixels. The phones that need this picture have little memory. */
const MOST_PIXELS = 4_000_000;
/** Metres in reality, but never thinner than so many points. */
const ROADS = { path: 3, street: 7, major: 10 } as const;
const THINNEST = { path: 1.4, street: 1.6, major: 2.4 } as const;
/** Points per metre from which on a house is more than a dot, a thread more than a hair, and a stone on the path more than dust. */
const HOUSES_FROM = 0.3;
const THREAD_FROM = 0.9;
/** Seen from outside, a patch of the quilt is as large as a fingernail, or nobody would recognise the pattern. */
const PATCH_POINTS = 0.95;
/** How far the pattern steps back. */
const QUIETER = 0.34;
/** Points between two trees on the globe in the hand. */
const GROVE_POINTS = 15;
/** Squares of the pattern that are remembered. The screen of a tablet needs twenty of them. */
const KNOWN = 90;

export interface GroundWish {
  map: GlobeMap;
  theme: RealmTheme;
  /** All of the globe, with nothing around it. */
  whole: boolean;
  frame: Frame;
}
export interface LaidGround extends GroundWish {
  image: SkImage;
}

const looks = new WeakMap<RealmTheme, FlatLook>();
export function lookOf(theme: RealmTheme): FlatLook {
  let look = looks.get(theme);
  if (!look) {
    look = flatLook(theme);
    looks.set(theme, look);
  }
  return look;
}
/** What lies outside of the globe. */
export const outsideOf = (theme: RealmTheme): string => shadow(lookOf(theme).middle, 0.35);

const same = (a: GroundWish, b: GroundWish): boolean => a.map === b.map && a.theme === b.theme && a.whole === b.whole;

export function createGround() {
  const store = createStore<{ laid: LaidGround | null }>(() => ({ laid: null }));
  let coming: GroundWish | null = null;
  let newest = 0;
  /** Pieces of the pattern and trees by square. They belong to one theme and one map. */
  const pieces = new Map<string, FlatPiece[]>();
  const trees = new Map<string, FlatTree[]>();
  let piecesOf: RealmTheme | null = null;
  let treesOf: GlobeMap | null = null;

  function* patternIn(theme: RealmTheme, west: number, south: number, east: number, north: number) {
    if (piecesOf !== theme) pieces.clear();
    piecesOf = theme;
    for (let row = Math.floor(south / FLAT_M); row * FLAT_M < north; row++)
      for (let column = Math.floor(west / FLAT_M); column * FLAT_M < east; column++) {
        const key = `${column},${row}`;
        let found = pieces.get(key);
        if (!found) {
          found = [];
          for (const more of flatPieces(theme, column, row)) {
            found.push(...more);
            yield null;
          }
          if (pieces.size >= KNOWN) pieces.delete(pieces.keys().next().value!);
          pieces.set(key, found);
        }
        yield found;
      }
  }
  function* treesIn(map: GlobeMap, { x, y, width, height }: Frame): Generator<FlatTree[]> {
    if (treesOf !== map) trees.clear();
    treesOf = map;
    for (let row = Math.floor((y - height / 2) / FLAT_M); row * FLAT_M < y + height / 2; row++)
      for (let column = Math.floor((x - width / 2) / FLAT_M); column * FLAT_M < x + width / 2; column++) {
        const key = `${column},${row}`;
        const found = trees.get(key) ?? flatTrees(map, column, row);
        if (trees.size >= KNOWN) trees.delete(trees.keys().next().value!);
        trees.set(key, found);
        yield found;
      }
  }

  /** `quick` = without the pattern, which takes the longest. */
  function* draw(canvas: SkCanvas, { map, theme, whole, frame }: GroundWish, quick: boolean): Generator<unknown> {
    const look = lookOf(theme);
    const { scale } = frame;
    const { radiusM } = map;
    const point = 1 / scale;
    const [west, south] = [frame.x - frame.width / 2, frame.y - frame.height / 2];
    const [east, north] = [frame.x + frame.width / 2, frame.y + frame.height / 2];
    const used: Array<{ dispose(): void }> = [];
    const own = <T extends { dispose(): void }>(thing: T): T => {
      used.push(thing);
      return thing;
    };
    /** Once more below everything that is sewn on, a little to the south: that makes it felt. */
    const lifted = (path: SkPath, paint: SkPaint, metres = 1): void => {
      canvas.save();
      canvas.translate(0, -Math.max(metres, 1.2 * point));
      canvas.drawPath(path, paint);
      canvas.restore();
    };
    const dashed = (colour: string, width: number, on: number, off: number): SkPaint => {
      const paint = own(line(colour, width));
      paint.setPathEffect(own(Skia.PathEffect.MakeDash([on, off])));
      return paint;
    };

    try {
      canvas.translate((frame.width / 2) * scale, (frame.height / 2) * scale);
      canvas.scale(scale, -scale);
      canvas.translate(-frame.x, -frame.y);
      if (!whole) canvas.drawColor(Skia.Color(outsideOf(theme)));
      const island = own(Skia.PathBuilder.Make().addCircle(0, 0, radiusM).build());
      if (!whole) lifted(island, own(fill(shadow(outsideOf(theme), 0.25))), 4);
      canvas.save();
      canvas.clipPath(island, ClipOp.Intersect, true);
      canvas.drawPath(island, own(fill(quick ? look.middle : look.base)));

      if (!quick) {
        // the globe in the hand is a toy: the same pattern, but larger
        const times = whole ? Math.max(1, PATCH_POINTS / scale) : 1;
        canvas.save();
        canvas.scale(times, times);
        const paints = look.floor.map((colour) => own(fill(colour)));
        for (const found of patternIn(theme, west / times, south / times, east / times, north / times)) {
          yield;
          if (!found) continue;
          for (const [i, paint] of paints.entries()) {
            const rings = found.flatMap((piece) => (piece.colour === i ? piece.rings : []));
            if (!rings.length) continue;
            const path = pathOf(rings, true);
            canvas.drawPath(path, paint);
            path.dispose();
          }
        }
        const threads = flatThreads(theme, radiusM / times);
        if (threads.length)
          canvas.drawPath(own(pathOf(threads, false)), dashed(look.margin, (1.6 * point) / times, 3.4, 2.6));
        canvas.restore();
        // the carpet lies below everything else: streets and houses are read first
        canvas.drawPath(island, own(fill(alpha(look.middle, QUIETER))));
        yield;
      }

      const here = whole ? map : cut(map, frame, frame.width / 2, frame.height / 2);
      const dark = alpha(shadow(look.middle, 0.55), 0.5);
      const sewn = scale >= THREAD_FROM;

      const parks = own(pathOf(here.parks, true));
      lifted(parks, own(fill(dark)));
      yield;
      canvas.drawPath(parks, own(fill(look.green)));
      canvas.drawPath(parks, own(line(look.greenRim, Math.max(0.5, 1.2 * point))));
      if (sewn) canvas.drawPath(parks, dashed(mix(look.green, '#ffffff', 0.45), 0.45, 1.6, 1.5));
      yield;

      const water = own(pathOf(here.water, true));
      canvas.drawPath(water, own(line(look.shore, Math.max(5, 3 * point))));
      canvas.drawPath(water, own(fill(look.deep)));
      canvas.save();
      canvas.clipPath(water, ClipOp.Intersect, true);
      canvas.drawPath(water, own(line(look.shallow, Math.max(7, 4 * point))));
      // the land throws its shadow on the water
      canvas.translate(0, -Math.max(0.6, 0.8 * point));
      canvas.drawPath(water, own(line(alpha(shadow(look.deep, 0.4), 0.45), Math.max(1.4, 1.2 * point))));
      canvas.restore();
      yield;

      for (const kind of ['path', 'street', 'major'] as const) {
        const road = own(
          pathOf(
            here.roads.flatMap(({ c, p }) => (c === kind ? [p] : [])),
            false,
          ),
        );
        const width = Math.max(ROADS[kind], THINNEST[kind] * point);
        const hem = kind === 'path' ? 0.7 : 1.5;
        lifted(road, own(line(dark, width + (sewn ? hem : 0))));
        yield;
        if (sewn) canvas.drawPath(road, own(line(kind === 'path' ? look.trailRim : look.kerb, width + hem)));
        const face = { path: look.trail, street: look.street, major: look.major }[kind];
        canvas.drawPath(road, own(line(sewn || kind === 'path' ? face : look.kerb, width)));
        if (sewn && kind === 'path') canvas.drawPath(road, dashed(look.stone, 1.35, 0.01, 3.4));
        if (sewn && kind !== 'path') canvas.drawPath(road, dashed(look.dash, 0.5, 2.6, 2.8));
        yield;
      }

      if (scale >= HOUSES_FROM) {
        const roofs = look.roofs.map((): number[][] => []);
        here.buildings.forEach(({ p }) => {
          // the same roof on every walk: it belongs to the place of the house, not to the order of the list
          roofs[Math.abs(Math.round((p[0] ?? 0) * 7 + (p[1] ?? 0) * 13)) % roofs.length]!.push(p);
        });
        const shade = own(fill(dark));
        const houses = roofs.map((rings) => own(pathOf(rings, true)));
        for (const path of houses) lifted(path, shade, 1.6);
        yield;
        for (const [i, path] of houses.entries()) {
          const roof = mix(look.roofs[i]!, look.kerb, 0.3);
          canvas.drawPath(path, own(fill(roof)));
          canvas.save();
          canvas.clipPath(path, ClipOp.Intersect, true);
          canvas.drawPath(path, own(line(mix(roof, '#ffffff', 0.5), Math.max(1.4, 1.6 * point))));
          canvas.restore();
          yield;
        }
      }

      const [shade, ...leaves] = [alpha(shadow(look.green, 0.6), 0.42), ...look.leaves].map((colour) =>
        own(fill(colour)),
      );
      const lit = look.leaves.map((colour) => own(fill(mix(colour, '#fff6d8', 0.24))));
      const planted = whole ? [[...flatGroves(map, GROVE_POINTS / scale)]] : treesIn(map, frame);
      for (const some of planted) {
        for (const { x, y, r } of some) canvas.drawCircle(x + r * 0.16, y - r * 0.34, r * 1.04, shade!);
        for (const { x, y, r, leaves: kind } of some) {
          canvas.drawCircle(x, y, r, leaves[kind]!);
          canvas.drawCircle(x - r * 0.2, y + r * 0.24, r * 0.64, lit[kind]!);
        }
        yield;
      }
      canvas.restore();
      if (!whole) canvas.drawPath(island, own(line(alpha('#ffffff', 0.55), 2.4)));
    } finally {
      for (const one of used) one.dispose();
    }
  }

  function lay(wish: GroundWish, image: SkImage): void {
    const { laid } = store.getState();
    store.setState({ laid: { ...wish, image } });
    retire(laid?.image);
  }

  return {
    store,
    /** Paints this piece of the map, unless what is there or on its way is enough for it. */
    async want(wish: GroundWish): Promise<void> {
      const { laid } = store.getState();
      if (coming && same(coming, wish) && stillFits(coming.frame, wish.frame)) return;
      if (!coming && laid && same(laid, wish) && stillFits(laid.frame, wish.frame)) return;
      const mine = ++newest;
      coming = wish;
      const paint = (quick: boolean): Promise<SkImage | null> =>
        paintSlowly(
          {
            width: wish.frame.width * wish.frame.scale,
            height: wish.frame.height * wish.frame.scale,
            density: PixelRatio.get(),
            mostPixels: MOST_PIXELS,
          },
          () => mine === newest,
          (canvas) => draw(canvas, wish, quick),
        ).catch(() => null);
      // nobody looks at an empty table: first everything without the pattern, which a slow phone needs a moment for
      for (const quick of laid && same(laid, wish) ? [false] : [true, false]) {
        const image = await paint(quick);
        if (mine !== newest) {
          image?.dispose();
          return;
        }
        if (image) lay(wish, image);
      }
      coming = null;
    },
    /** The globe has moved, or somebody else plays: nothing of the old streets stays. */
    forget(): void {
      newest++;
      coming = null;
      const { laid } = store.getState();
      store.setState({ laid: null });
      retire(laid?.image);
      pieces.clear();
      trees.clear();
      [piecesOf, treesOf] = [null, null];
    },
  };
}
export const ground = createGround();
