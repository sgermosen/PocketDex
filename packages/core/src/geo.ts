/**
 * Flat-earth geometry for a globe of at most 2 km radius.
 * World axes in metres: x grows to the east, y grows to the north.
 */

import { BALANCE } from './balance.ts';
import type { Ring } from './ids.ts';

export interface LatLng {
  lat: number;
  lng: number;
}
export interface Vec2 {
  x: number;
  y: number;
}

export const M_PER_DEG = 111_320;
const RAD = Math.PI / 180;

/** Metres east/north of `origin`. Accurate to well under 1 % at globe size. */
export function project(origin: LatLng, p: LatLng): Vec2 {
  let dLng = p.lng - origin.lng;
  if (dLng > 180) dLng -= 360;
  if (dLng < -180) dLng += 360;
  return { x: dLng * M_PER_DEG * Math.cos(origin.lat * RAD), y: (p.lat - origin.lat) * M_PER_DEG };
}

export function unproject(origin: LatLng, v: Vec2): LatLng {
  return { lat: origin.lat + v.y / M_PER_DEG, lng: origin.lng + v.x / (M_PER_DEG * Math.cos(origin.lat * RAD)) };
}

export const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Compass bearing from a to b in degrees, 0 = north, clockwise. */
export function bearing(a: Vec2, b: Vec2): number {
  return ((Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI + 360) % 360;
}

/** Ring of a point given its distance to the globe centre. */
export function ringOf(distanceM: number, globeRadiusM: number): Ring {
  const share = distanceM / globeRadiusM;
  const [inner, outer] = BALANCE.reach.ringEdges;
  return share < inner ? 0 : share < outer ? 1 : 2;
}

export interface LatticeCell {
  /** Globally stable integer coordinates. Same for every device in the same place. */
  band: number;
  i: number;
  j: number;
  /** Cell centre in metres relative to the query origin. */
  pos: Vec2;
}

const BAND_DEG = 0.25;

/**
 * Cells of a global square lattice that touch a disc. Longitude is scaled per latitude band
 * (0.25 degrees), so cells keep their size everywhere and every device computes the same ones.
 */
export function latticeCells(origin: LatLng, center: Vec2, radiusM: number, spacingM: number): LatticeCell[] {
  const c = unproject(origin, center);
  const dLat = (radiusM + spacingM) / M_PER_DEG;
  const step = spacingM / M_PER_DEG;
  const out: LatticeCell[] = [];
  const jMin = Math.floor((c.lat - dLat) / step);
  const jMax = Math.floor((c.lat + dLat) / step);
  for (let j = jMin; j <= jMax; j++) {
    const lat = (j + 0.5) * step;
    const band = Math.floor(lat / BAND_DEG);
    const cos = Math.max(0.05, Math.cos((band + 0.5) * BAND_DEG * RAD));
    const stepLng = step / cos;
    const dLng = (radiusM + spacingM) / (M_PER_DEG * cos);
    const iMin = Math.floor((c.lng - dLng) / stepLng);
    const iMax = Math.floor((c.lng + dLng) / stepLng);
    for (let i = iMin; i <= iMax; i++) {
      const pos = project(origin, { lat, lng: (i + 0.5) * stepLng });
      if (distance(pos, center) <= radiusM + spacingM * 0.71) out.push({ band, i, j, pos });
    }
  }
  return out;
}

/**
 * Region packs that cover a globe: web-mercator tiles at zoom 12 (95 km2 at the equator, 43 in Munich, 24 in Oslo). They are this big on
 * purpose, so that downloading one never tells the server where the family is.
 */
export function atlasPacks(center: LatLng, radiusM: number, zoom = 12): string[] {
  const n = 2 ** zoom;
  const tx = (lng: number): number => Math.floor(((lng + 180) / 360) * n);
  const ty = (lat: number): number =>
    Math.floor(((1 - Math.log(Math.tan(lat * RAD) + 1 / Math.cos(lat * RAD)) / Math.PI) / 2) * n);
  const a = unproject(center, { x: -radiusM, y: radiusM });
  const b = unproject(center, { x: radiusM, y: -radiusM });
  const ids: string[] = [];
  for (let x = tx(a.lng); x <= tx(b.lng); x++) {
    for (let y = ty(a.lat); y <= ty(b.lat); y++) ids.push(`${zoom}/${((x % n) + n) % n}/${y}`);
  }
  return ids;
}
