/** A village drawn by hand, in the form in which an Overpass server answers. Places are metres from the tile's corner. */
import { unproject } from '@game/core';
import type { OsmElement, OsmPoint, Tags } from '../../src/atlas/osm/types.ts';
import type { Tile } from '../../src/atlas/tile.ts';

type XY = readonly [x: number, y: number];

export class Village {
  readonly elements: OsmElement[] = [];
  private readonly tile: Tile;
  private nextId = 1;

  constructor(tile: Tile) {
    this.tile = tile;
  }

  /** Overpass writes seven decimals, about one centimetre. */
  place([x, y]: XY): OsmPoint {
    const { lat, lng } = unproject(this.tile.origin, { x, y });
    return { lat: Number(lat.toFixed(7)), lon: Number(lng.toFixed(7)) };
  }

  node(tags: Tags, at: XY): this {
    this.elements.push({ type: 'node', id: this.nextId++, ...this.place(at), tags });
    return this;
  }

  way(tags: Tags, ...points: XY[]): this {
    this.elements.push({ type: 'way', id: this.nextId++, geometry: points.map((p) => this.place(p)), tags });
    return this;
  }

  /** Closed way around a rectangle. */
  field(tags: Tags, [x, y]: XY, width: number, height: number): this {
    return this.way(tags, ...rectangle([x, y], width, height));
  }

  multipolygon(tags: Tags, members: Array<{ role: 'outer' | 'inner'; points: XY[] }>): this {
    this.elements.push({
      type: 'relation',
      id: this.nextId++,
      tags: { type: 'multipolygon', ...tags },
      members: members.map(({ role, points }) => ({
        type: 'way',
        ref: this.nextId++,
        role,
        geometry: points.map((p) => this.place(p)),
      })),
    });
    return this;
  }
}

/** Counter-clockwise, first point repeated. */
export const rectangle = ([x, y]: XY, width: number, height: number): XY[] => [
  [x, y],
  [x + width, y],
  [x + width, y + height],
  [x, y + height],
  [x, y],
];
