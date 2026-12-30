/** Web-mercator tiles at zoom 12, the unit in which maps are asked for: 95 km² at the equator, 43 in Munich, 24 in Oslo. */
import type { LatLng } from '@game/core';
import { atlasPacks, M_PER_DEG, project } from '@game/core';
import type { Box } from './geometry.ts';

export const ZOOM = 12;
/** Tiles around the world, and from pole to pole. */
export const TILES = 2 ** ZOOM;

export interface Tile {
  x: number;
  y: number;
  /** "12/x/y", as in AtlasPack.id. */
  id: string;
  /** South-west corner. */
  origin: LatLng;
  /** Metres in the projection of @game/core with this origin. */
  width: number;
  height: number;
  areaKm2: number;
}

const latitudeOfLine = (y: number): number => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / TILES))) * 180) / Math.PI;

export function tileAt(x: number, y: number): Tile {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= TILES || y >= TILES) {
    throw new RangeError('There is no such map tile');
  }
  const origin = { lat: latitudeOfLine(y + 1), lng: (x / TILES) * 360 - 180 };
  const width = (360 / TILES) * M_PER_DEG * Math.cos((origin.lat * Math.PI) / 180);
  const height = (latitudeOfLine(y) - origin.lat) * M_PER_DEG;
  return { x, y, id: `${ZOOM}/${x}/${y}`, origin, width, height, areaKm2: (width * height) / 1e6 };
}

/** The square in which a place lies, as "12/x/y". */
export const squareOf = (place: LatLng): string => atlasPacks(place, 0, ZOOM)[0]!;

/** South, west, north, east in degrees, with a margin so that nothing at the border is cut in half. */
export function boundsOf(tile: Tile, marginM: number): [south: number, west: number, north: number, east: number] {
  const lat = marginM / M_PER_DEG;
  const lng = lat / Math.max(0.05, Math.cos((tile.origin.lat * Math.PI) / 180));
  const { origin } = tile;
  return [
    Math.max(-90, origin.lat - lat),
    Math.max(-180, origin.lng - lng),
    Math.min(90, latitudeOfLine(tile.y) + lat),
    Math.min(180, origin.lng + 360 / TILES + lng),
  ];
}

/** The tile in its own metres. */
export const frameOf = (tile: Tile, margin = 0): Box => ({
  left: -margin,
  bottom: -margin,
  right: tile.width + margin,
  top: tile.height + margin,
});

export const toMetres = (tile: Tile, p: LatLng): { x: number; y: number } => project(tile.origin, p);
