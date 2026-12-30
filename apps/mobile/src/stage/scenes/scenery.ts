/**
 * Arranges the things of a globe around a small stage: tall ones frame the picture, small ones lie at the front. Everything has its turn before
 * something comes twice, and a thing keeps to its real size. Pure.
 */
import type { PropSpec, RealmDef } from '@game/core';
import type { V3 } from '../math.ts';
import { mix, seeded } from '../math.ts';

export interface Scenery {
  key: string;
  id: string;
  at: V3;
  /** Degrees. */
  yaw: number;
  /** Metres tall. */
  height: number;
}

/** Place in the picture: compass angle (0 = towards the viewer, 90 = right), distance in metres, height range. */
interface Spot {
  angle: number;
  away: number;
  tall: [number, number];
}

export type Layout = 'encounter' | 'garden' | 'match' | 'camp';
const SPOTS: Record<Layout, Spot[]> = {
  // the first six are what a phone shows, upright and narrow. Nothing stands right behind the head
  encounter: [
    { angle: 199, away: 3.8, tall: [1.7, 2.6] },
    { angle: 173, away: 6, tall: [2.6, 4] },
    { angle: 212, away: 1.8, tall: [0.5, 0.95] },
    { angle: 162, away: 4.4, tall: [1.8, 2.8] },
    { angle: 190, away: 7.3, tall: [3, 4.4] },
    { angle: 151, away: 2.2, tall: [0.5, 0.95] },
    { angle: 236, away: 4.4, tall: [2, 3.4] },
    { angle: 122, away: 4.8, tall: [2, 3.4] },
    { angle: 152, away: 6.6, tall: [2.6, 4.2] },
    { angle: 104, away: 1.9, tall: [0.4, 0.9] },
  ],
  match: [
    { angle: 226, away: 4.6, tall: [2.2, 3.2] },
    { angle: 134, away: 4.8, tall: [2.4, 3.4] },
    { angle: 196, away: 6, tall: [2.8, 3.8] },
    { angle: 164, away: 6.2, tall: [2.8, 3.8] },
    { angle: 246, away: 6.2, tall: [2.6, 3.6] },
    { angle: 114, away: 6.4, tall: [2.6, 3.6] },
  ],
  // nothing in the middle: it would grow right out of the wardrobe
  garden: [
    { angle: 206, away: 7.8, tall: [2.8, 4] },
    { angle: 154, away: 7.8, tall: [2.8, 4] },
    { angle: 232, away: 7.6, tall: [2.4, 3.6] },
    { angle: 128, away: 7.6, tall: [2.4, 3.6] },
    { angle: 262, away: 7.4, tall: [1.2, 2.4] },
    { angle: 98, away: 7.4, tall: [1.2, 2.4] },
    { angle: 292, away: 6.8, tall: [0.6, 1] },
    { angle: 66, away: 6.8, tall: [0.6, 1] },
  ],
  camp: [
    { angle: 176, away: 5.6, tall: [2.6, 3.6] },
    { angle: 214, away: 5.4, tall: [2.6, 3.8] },
    { angle: 146, away: 5.4, tall: [2.6, 3.8] },
    { angle: 246, away: 5, tall: [2.2, 3.2] },
    { angle: 114, away: 5, tall: [2.2, 3.2] },
  ],
};

/** A scene is a stage, so a castle may shrink. Smaller than this share of its smallest real size it would be a toy. */
export const SMALLEST_SHARE = 0.6;
/** The heights that suit a thing at this place, or null. */
function heightsAt({ size }: PropSpec, { tall }: Spot): [number, number] | null {
  const [low, high] = [Math.max(tall[0], size[0] * SMALLEST_SHARE), Math.min(tall[1], size[1])];
  return low <= high ? [low, high] : null;
}

function shuffled<T>(all: readonly T[], dice: () => number): T[] {
  const out = [...all];
  for (let i = out.length - 1; i > 0; i--) {
    const k = Math.floor(dice() * (i + 1));
    [out[i], out[k]] = [out[k]!, out[i]!];
  }
  return out;
}

/** A place for every thing, the first places first. Whoever fits nowhere else may send somebody to another place. */
function seats(spots: readonly Spot[], bag: readonly PropSpec[]): Array<PropSpec | undefined> {
  const taken = new Array<PropSpec | undefined>(spots.length).fill(undefined);
  const sit = (prop: PropSpec, asked: Set<number>): boolean => {
    const fits = spots.flatMap((spot, i) => (heightsAt(prop, spot) && !asked.has(i) ? [i] : []));
    for (const i of [...fits.filter((k) => !taken[k]), ...fits.filter((k) => taken[k])]) {
      if (asked.has(i)) continue;
      asked.add(i);
      const other = taken[i];
      if (other && !sit(other, asked)) continue;
      taken[i] = prop;
      return true;
    }
    return false;
  };
  for (const prop of bag) sit(prop, new Set());
  return taken;
}

/**
 * `meeting` = another picture for every meeting, and the same one when the app is opened again. Without it there is one picture for each globe.
 * `room` = how much wider than usual everything stands.
 */
export function arrange(realm: RealmDef, layout: Layout, room = 1, meeting = ''): Scenery[] {
  const dice = seeded(`${realm.id}:${layout}:${meeting}`);
  const dry = realm.props.filter((prop) => prop.on !== 'water' && prop.on !== 'roof');
  if (dry.length === 0) return [];
  const mirror = dice() < 0.5 ? 1 : -1;
  const spots = SPOTS[layout];
  const found = seats(spots, shuffled(dry, dice));
  // there are more places than things: trees and lamps come again, but a sight of the globe is there only once
  const modest = dry.filter((prop) => prop.on !== 'edge');
  spots.forEach((spot, i) => {
    if (found[i]) return;
    const times = (prop: PropSpec): number => found.filter((one) => one === prop).length;
    const fits = shuffled(modest.length ? modest : dry, dice).filter((prop) => heightsAt(prop, spot));
    const next = (prop: PropSpec): number =>
      Math.min(...spots.map((other, k) => (found[k] === prop ? between(spot, other) : Number.POSITIVE_INFINITY)));
    // the one that was there least often, and of these the one whose twin stands farthest away
    found[i] = fits.sort((a, b) => times(a) - times(b) || next(b) - next(a))[0];
  });
  return spots.flatMap((spot, i): Scenery[] => {
    const prop = found[i];
    const heights = prop && heightsAt(prop, spot);
    const turned = 180 + (spot.angle - 180) * mirror;
    const angle = ((turned + (dice() - 0.5) * 6) * Math.PI) / 180;
    const away = spot.away * room * mix(0.96, 1.06, dice());
    const yaw = turned - 180 + (dice() - 0.5) * 50;
    const height = heights ? mix(heights[0], heights[1], dice()) : 0;
    if (!prop || !heights) return [];
    return [
      { key: `${i}-${prop.id}`, id: prop.id, at: [Math.sin(angle) * away, 0, Math.cos(angle) * away], yaw, height },
    ];
  });
}

const between = (a: Spot, b: Spot): number => {
  const [u, v] = [(a.angle * Math.PI) / 180, (b.angle * Math.PI) / 180];
  return Math.hypot(Math.sin(u) * a.away - Math.sin(v) * b.away, Math.cos(u) * a.away - Math.cos(v) * b.away);
};

const LATEST_MS = 1800;
/**
 * How a thing moves by itself: a lamp sways, water ripples. Some have nothing that could move. `key` is another one for each of them:
 * two lamps next to each other are late by different times, otherwise they would nod like soldiers.
 */
export function ownLife(clips: Record<string, number>, key: string): { clip?: string; late?: number } {
  return 'idle' in clips ? { clip: 'idle', late: Math.round(seeded(key)() * LATEST_MS) } : {};
}
