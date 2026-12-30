/** Where the globe comes to stand, in numbers. The one file that knows how points on the screen and metres in the streets belong together. */
import type { LatLng, Vec2 } from '@game/core';
import { atlasPacks, BALANCE, project, unproject } from '@game/core';

/** Points beside the glass, for an arrow with its edge and a little air. */
const BESIDE = 66;
/** Felt ring around the glass, with a seam. */
export const RIM = 9;
/** The map ends here, as every map of this kind. */
const MAX_LAT = 85;
/** More squares are never looked at together. Only near the poles, where they are small, there would be more. */
export const MOST_SQUARES = 9;

export interface Size {
  width: number;
  height: number;
}
/** What a window or a picture shows. All of them lie on the same flat ground, on which the middle is measured in metres. */
export interface Frame extends Size {
  middle: Vec2;
  /** Points per metre. */
  scale: number;
}
export type Direction = 'north' | 'east' | 'south' | 'west';

/**
 * How wide the glass is on a map with this shorter side. The size of the globe makes no difference: the streets get smaller, not the glass
 * larger.
 */
export function glassOf(side: number): number {
  'worklet';
  return Math.max(side * 0.55, Math.min(side * 0.7, side - 2 * BESIDE));
}

/** Points per metre. */
export function scaleFor(radiusM: number, side: number): number {
  'worklet';
  return glassOf(side) / (2 * radiusM);
}

export const radiusAt = (scale: number, side: number): number => glassOf(side) / (2 * scale);

/** From 1 km on nobody writes 50 metres any more, and "1.1 km" must not stand there twice. */
export const stepOfSize = (radiusM: number): number => (radiusM < 1_000 ? 50 : 100);
/** The next size that somebody can say. */
export function sizeNear(radiusM: number): number {
  const steps = stepOfSize(radiusM);
  const { minGlobeM, maxGlobeM } = BALANCE.reach;
  return Math.min(maxGlobeM, Math.max(minGlobeM, Math.round(radiusM / steps) * steps));
}

/** The middle in metres after a finger has pushed the map by so many points. Whoever pushes it to the right looks further to the west. */
export function moved(from: Vec2, dx: number, dy: number, scale: number): Vec2 {
  'worklet';
  return { x: from.x - dx / scale, y: from.y + dy / scale };
}

/** Does the picture still fill the whole window, and is it sharp enough while something moves? */
export function covers(picture: Frame, window: Frame): boolean {
  'worklet';
  const zoom = window.scale / picture.scale;
  return (
    zoom > 0.7 &&
    zoom < 1.5 &&
    Math.abs(window.middle.x - picture.middle.x) <=
      picture.width / picture.scale / 2 - window.width / window.scale / 2 &&
    Math.abs(window.middle.y - picture.middle.y) <=
      picture.height / picture.scale / 2 - window.height / window.scale / 2
  );
}

/** Good enough to stay when everything rests: sharp, and with room on all sides for the next push. */
export function isFresh(picture: Frame, window: Frame): boolean {
  const [x, y] = [window.middle.x - picture.middle.x, window.middle.y - picture.middle.y];
  return (
    Math.abs(window.scale / picture.scale - 1) < 0.01 &&
    Math.abs(x) * window.scale < window.width * 0.12 &&
    Math.abs(y) * window.scale < window.height * 0.12
  );
}

/** So many metres east and north of a place: a place again, also on the other side of the 180th meridian. */
export function placeAt(origin: LatLng, metres: Vec2): LatLng {
  const { lat, lng } = unproject(origin, metres);
  return {
    lat: Math.min(MAX_LAT, Math.max(-MAX_LAT, lat)),
    lng: lng >= 180 ? lng - 360 : lng < -180 ? lng + 360 : lng,
  };
}

/** A phone can be further north than every map. Then the last place on it is the nearest one for a globe. */
export const onTheMap = (place: LatLng): LatLng => placeAt(place, { x: 0, y: 0 });

const AWAY: Record<Direction, Vec2> = {
  north: { x: 0, y: 1 },
  east: { x: 1, y: 0 },
  south: { x: 0, y: -1 },
  west: { x: -1, y: 0 },
};
/** One touch of an arrow: a quarter of the way to the edge. */
export function step(center: LatLng, direction: Direction, radiusM: number): LatLng {
  const { x, y } = AWAY[direction];
  return placeAt(center, { x: (x * radiusM) / 4, y: (y * radiusM) / 4 });
}

/** The squares of the map that can be seen in a window of this size, the one in the middle first. */
export function squaresFor(center: LatLng, radiusM: number, { width, height }: Size): string[] {
  if (width <= 0 || height <= 0) return [];
  const side = Math.min(width, height);
  const half = side / 2 / scaleFor(radiusM, side);
  const ids = new Set<string>();
  const add = (at: LatLng, reach: number): void => {
    for (const id of atlasPacks(at, reach)) ids.add(id);
  };
  for (const share of [0.01, 0.25, 0.5, 0.75, 1]) add(center, half * share);
  // the longer side of the window sees further: the same window, pushed along it
  const further = half * (Math.max(width, height) / side - 1);
  const steps = Math.ceil(further / half);
  for (let i = 1; i <= steps; i++) {
    const metres = (further * i) / steps;
    for (const way of width > height ? (['east', 'west'] as const) : (['north', 'south'] as const))
      add(placeAt(center, { x: AWAY[way].x * metres, y: AWAY[way].y * metres }), half);
  }
  return [...ids].slice(0, MOST_SQUARES);
}

export const minutesToEdge = (radiusM: number): number => Math.round(radiusM / BALANCE.movement.familyPaceMPerMin);

/** Where the globe ends for somebody whose rules end earlier than the glass. null = for this player it is all of it. */
export const ownEdge = (radiusM: number, allowedM: number): number | null => (allowedM < radiusM ? allowedM : null);

/** Free of the shadow of the pin. */
const BELOW_PIN = 8;
/**
 * Where the words at that line begin, in points below the middle of the glass: the first of their lines lies on it. Close to the ring all of them
 * would leave the glass and end behind an arrow, so there they stand higher.
 */
export const wordsAt = (glass: number, share: number, high: { firstLine: number; all: number }): number =>
  Math.max(BELOW_PIN, Math.min((glass / 2) * share - high.firstLine / 2, glass / 2 - RIM - high.all));

/** Closer than a metre it is the same middle: so far apart are two numbers after a way there and back. */
export function isSameGlobe(globe: PlacedSize, other: PlacedSize): boolean {
  const { x, y } = project(globe.center, other.center);
  return globe.radiusM === other.radiusM && Math.hypot(x, y) < 1;
}
interface PlacedSize {
  center: LatLng;
  radiusM: number;
}

/** From here on the flat ground around `ground` and the round Earth would not fit together any more. */
export function isFarAway(ground: LatLng, center: LatLng): boolean {
  const { x, y } = project(ground, center);
  return Math.hypot(x, y) > 20_000;
}
