/**
 * Invents a map for any tile on earth: always the same one, without any network, and joined seamlessly to the tiles
 * around it. It is what every developer, every test and every demo sees, and never pretends to be a real place.
 */
import type { AtlasPack, Vec2 } from '@game/core';
import { hash32, Rng } from '@game/core';
import type { Line } from '../geometry.ts';
import { centroid, clipLine, clipRing, flat, flatRing, simplifyLine, simplifyRing } from '../geometry.ts';
import type { NamedWay } from '../osm/names.ts';
import { namesOn } from '../osm/names.ts';
import type { Tile } from '../tile.ts';
import { frameOf, TILES } from '../tile.ts';
import { letOthersWork } from '../turns.ts';
import { Block, Side } from './block.ts';
import type { Corner, River } from './lattice.ts';
import { aroundEarth, bridgeReach, CELL, cellsPerTile, eastLine, isRiver, northLine, river } from './lattice.ts';
import { signOfLine, signsOf } from './names.ts';
import type { Street } from './plan.ts';
import { Plan } from './plan.ts';
import { furnish, THEMES } from './themes.ts';

export const TOWN_ATTRIBUTION = 'An invented town, not a real map';
/** When the rules of the town changed last. The same tile is the same pack until then, so phones need it only once. */
export const TOWN_DATE = Date.UTC(2026, 11, 30);

const TOLERANCE = 0.8;

/** So many neighbourhoods further on a long street has another name. */
const SAME_SIGN = 8;

/** Something that was invented in its own frame, and where that frame stands in the tile. */
interface Placed<T> {
  at: Vec2;
  what: T;
}

export async function inventTown(tile: Tile): Promise<AtlasPack> {
  const n = cellsPerTile(tile.y);
  const west = tile.x * n;
  const north = tile.y * n;
  const net = new Net(n);
  const plans: Array<Placed<Plan> & { seed: number }> = [];
  const placeOf = (c: Corner): Vec2 => ({ x: (c.column - west) * CELL, y: (north + n - c.line) * CELL });

  // one more row of neighbourhoods on each side, because soft borders reach into the tile
  const fits = (y: number): boolean => y >= 0 && y < TILES && cellsPerTile(y) === n;
  const firstLine = fits(tile.y - 1) ? north - 1 : north;
  const lastLine = fits(tile.y + 1) ? north + n : north + n - 1;
  for (let line = firstLine; line <= lastLine; line++) {
    await letOthersWork();
    for (let column = west - 1; column <= west + n; column++) {
      const plan = new Plan();
      const corner = { n, column, line: line + 1 };
      const around = ((column % (TILES * n)) + TILES * n) % (TILES * n);
      const rng = new Rng(hash32('neighbourhood', n, around, line));
      furnish(THEMES[(around + 2 * line) % THEMES.length]!, plan, net.block(corner), rng);
      plans.push({ at: placeOf(corner), what: plan, seed: hash32('signs', n, around, line) });
    }
  }

  const scale = { x: tile.width / (n * CELL), y: tile.height / (n * CELL) };
  const pack = new Packer(tile, scale);
  for (const { corner, street, name } of net.streets()) {
    pack.street(placeOf(corner), street);
    if (name) pack.sign(placeOf(corner), { c: street.c, name, line: street.curve.points });
  }
  for (const { corner, river: r } of net.rivers()) {
    pack.water(placeOf(corner), r.water);
    for (const bank of r.banks) pack.park(placeOf(corner), bank);
  }
  for (const [i, { at, what, seed }] of plans.entries()) {
    if (i % n === 0) await letOthersWork();
    pack.plan(at, what);
    for (const { name, line } of signsOf(what.streets, seed)) pack.sign(at, { c: 'street', name, line });
  }
  await letOthersWork();
  const names = namesOn(pack.signs, tile);
  return { id: tile.id, origin: tile.origin, ...pack.out, names, attribution: TOWN_ATTRIBUTION, fetchedAt: TOWN_DATE };
}

interface NamedLine {
  corner: Corner;
  street: Street;
  name: string | null;
}

/** Main streets and rivers, each made once and shared by the neighbourhoods on both sides. */
class Net {
  private readonly n: number;
  private readonly eastLines = new Map<string, NamedLine>();
  private readonly northLines = new Map<string, NamedLine>();
  private readonly riverPieces = new Map<string, { corner: Corner; river: River; bridge: Street }>();

  constructor(n: number) {
    this.n = n;
  }

  /** The land between four main streets. corner is the one in the south-west. */
  block(corner: Corner): Block {
    const { n, column, line } = corner;
    const [se, nw] = [
      { n, column: column + 1, line },
      { n, column, line: line - 1 },
    ];
    const ne = { n, column: column + 1, line: line - 1 };
    const [south, north] = [this.east(corner), this.east(nw)];
    const [riverWest, riverEast] = [isRiver(corner), isRiver(se)];
    const west = riverWest ? this.river(corner).east : this.north(corner);
    const east = riverEast ? this.river(se).west : this.north(se);
    const up = { x: 0, y: CELL };
    const right = { x: CELL, y: 0 };
    const end = (street: Street, c: Corner): number => street.curve.length - (riverEast ? bridgeReach(c) : 0);
    const start = (c: Corner): number => (riverWest ? bridgeReach(c) : 0);
    return new Block(
      new Side(south, start(corner), end(south, se)),
      new Side(east, 0, east.curve.length, east.curve.moved(right)),
      new Side(north, end(north, ne), start(nw), north.curve.moved(up)),
      new Side(west, west.curve.length, 0),
    );
  }

  *streets(): Generator<NamedLine> {
    yield* this.eastLines.values();
    yield* this.northLines.values();
    for (const { corner, river: r, bridge } of this.riverPieces.values()) {
      for (const street of [r.west, r.east, bridge]) yield { corner, street, name: null };
    }
  }

  rivers(): Iterable<{ corner: Corner; river: River }> {
    return this.riverPieces.values();
  }

  private east(c: Corner): Street {
    return remember(this.eastLines, `${c.column}:${c.line}`, () => {
      const street = eastLine(c);
      const name = signOfLine(street.c, 'east', c.n, c.line, Math.floor(aroundEarth(c) / SAME_SIGN));
      return { corner: c, street, name };
    }).street;
  }
  private north(c: Corner): Street {
    return remember(this.northLines, `${c.column}:${c.line}`, () => {
      const street = northLine(c);
      const name = signOfLine(street.c, 'north', c.n, aroundEarth(c), Math.floor(c.line / SAME_SIGN));
      return { corner: c, street, name };
    }).street;
  }
  private river(c: Corner): River {
    const { n } = this;
    return remember(this.riverPieces, `${c.column}:${c.line}`, () => {
      const next = { n, column: c.column, line: c.line - 1 };
      const before = (corner: Corner): Corner => ({ ...corner, column: corner.column - 1 });
      const crossing = {
        southWest: this.east(before(c)),
        southEast: this.east(c),
        northWest: this.east(before(next)),
        northEast: this.east(next),
      };
      const piece = river(c, crossing);
      crossing.southWest.joints.push(crossing.southWest.curve.length - bridgeReach(c));
      crossing.southEast.joints.push(bridgeReach(c));
      crossing.northWest.joints.push(crossing.northWest.curve.length - bridgeReach(next));
      crossing.northEast.joints.push(bridgeReach(next));
      return { corner: c, river: piece, bridge: footBridge(piece) };
    }).river;
  }
}

/** A bridge only for walkers, half way between two main streets. */
function footBridge({ west, east }: River): Street {
  const from = west.curve.length * 0.5;
  const to = east.curve.nearest(west.curve.at(from)).walked;
  west.joints.push(from);
  east.joints.push(to);
  return new Plan().street('path', [west.curve.at(from), east.curve.at(to)]);
}

function remember<T>(map: Map<string, T>, key: string, make: () => T): T {
  const known = map.get(key);
  if (known) return known;
  const made = make();
  map.set(key, made);
  return made;
}

/** Moves everything into the tile, cuts at its border and rounds to whole metres. */
class Packer {
  readonly out: Pick<AtlasPack, 'roads' | 'parks' | 'water' | 'buildings' | 'spots'> = {
    roads: [],
    parks: [],
    water: [],
    buildings: [],
    spots: [],
  };
  readonly signs: NamedWay[] = [];
  private readonly tile: Tile;
  private readonly scale: Vec2;

  constructor(tile: Tile, scale: Vec2) {
    this.tile = tile;
    this.scale = scale;
  }

  street(at: Vec2, { c, curve, joints }: Street): void {
    const { width, height } = this.tile;
    const fixed = new Set(joints.map((walked) => curve.at(walked)));
    const places: Array<{ walked: number; p: Vec2 }> = [...fixed].map((p, i) => ({ walked: joints[i]!, p }));
    let walked = 0;
    curve.points.forEach((p, i) => {
      const before = curve.points[i - 1];
      if (before) walked += Math.hypot(p.x - before.x, p.y - before.y);
      places.push({ walked, p });
    });
    places.sort((a, b) => a.walked - b.walked);
    const line = simplifyLine(
      places.map((k) => k.p),
      TOLERANCE,
      (p) => fixed.has(p),
    );
    for (const part of clipLine(this.place(at, line), width, height)) {
      const p = flat(part);
      if (p.length >= 4) this.out.roads.push({ c, p });
    }
  }

  /** To the centimetre, so that two pieces of a street end at the same place and not next to it. */
  sign(at: Vec2, { c, name, line }: NamedWay): void {
    const placed = this.place(at, line).map(({ x, y }) => ({
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
    }));
    this.signs.push({ c, name, line: placed });
  }

  park(at: Vec2, ring: Line): void {
    this.area(this.out.parks, at, ring);
  }
  water(at: Vec2, ring: Line): void {
    this.area(this.out.water, at, ring);
  }

  plan(at: Vec2, plan: Plan): void {
    for (const street of plan.streets) this.street(at, street);
    for (const ring of plan.parks) this.park(at, ring);
    for (const ring of plan.water) this.water(at, ring);
    for (const { h, p } of plan.buildings) {
      const ring = this.place(at, p);
      // a house stands in exactly one tile, even when it reaches over the border
      if (this.holds(centroid(ring))) this.out.buildings.push({ h, p: flatRing(ring) });
    }
    for (const spot of plan.spots) {
      const [p] = this.place(at, [spot]) as [Vec2];
      if (this.holds(p)) this.out.spots.push({ x: Math.round(p.x), y: Math.round(p.y), k: spot.k });
    }
  }

  private area(list: number[][], at: Vec2, ring: Line): void {
    const placed = this.place(at, simplifyRing(ring, TOLERANCE));
    const p = flatRing(clipRing(placed, frameOf(this.tile)));
    if (p.length >= 6) list.push(p);
  }

  private holds(p: Vec2): boolean {
    return p.x >= 0 && p.y >= 0 && p.x < this.tile.width && p.y < this.tile.height;
  }

  private place(at: Vec2, points: Line): Vec2[] {
    return points.map((p) => ({ x: (p.x + at.x) * this.scale.x, y: (p.y + at.y) * this.scale.y }));
  }
}
