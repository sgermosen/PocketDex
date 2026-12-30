/** Arranges the things of a globe around a small stage: tall ones frame the picture, small ones lie at the front. Pure. */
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
  encounter: [
    { angle: 214, away: 2.7, tall: [2, 2.7] },
    { angle: 142, away: 3, tall: [2.2, 3] },
    { angle: 180, away: 5.2, tall: [2.6, 3.6] },
    { angle: 236, away: 4.4, tall: [2.2, 3.4] },
    { angle: 122, away: 4.8, tall: [2.2, 3.4] },
    { angle: 163, away: 6.6, tall: [3, 4.2] },
    { angle: 200, away: 7.2, tall: [3, 4.4] },
    { angle: 254, away: 1.75, tall: [0.45, 0.8] },
    { angle: 104, away: 1.8, tall: [0.4, 0.7] },
    { angle: 192, away: 2.3, tall: [0.5, 0.9] },
  ],
  match: [
    { angle: 226, away: 4.6, tall: [2.2, 3.2] },
    { angle: 134, away: 4.8, tall: [2.4, 3.4] },
    { angle: 196, away: 6, tall: [2.8, 3.8] },
    { angle: 164, away: 6.2, tall: [2.8, 3.8] },
    { angle: 246, away: 6.2, tall: [2.6, 3.6] },
    { angle: 114, away: 6.4, tall: [2.6, 3.6] },
  ],
  garden: [
    { angle: 180, away: 7.4, tall: [2.6, 3.6] },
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

/** Weighted lottery without putting the same thing twice in a row. */
function choose(props: readonly PropSpec[], dice: () => number, last: string | null): PropSpec {
  const free = props.length > 1 ? props.filter((prop) => prop.id !== last) : props;
  let ticket = dice() * free.reduce((sum, prop) => sum + prop.weight, 0);
  for (const prop of free) {
    ticket -= prop.weight;
    if (ticket <= 0) return prop;
  }
  return free[free.length - 1]!;
}

export function arrange(realm: RealmDef, layout: Layout, room = 1): Scenery[] {
  const dice = seeded(`${realm.id}:${layout}`);
  const dry = realm.props.filter((prop) => prop.on !== 'water' && prop.on !== 'roof');
  if (dry.length === 0) return [];
  const tallest = Math.max(...dry.map((prop) => prop.size[1]));
  const big = dry.filter((prop) => prop.size[1] >= tallest * 0.45);
  const small = dry.filter((prop) => prop.size[1] < tallest * 0.45);
  let last: string | null = null;
  return SPOTS[layout].map((spot, i): Scenery => {
    const wantsBig = spot.tall[1] > 1.1;
    const pool = wantsBig ? (big.length ? big : dry) : small.length ? small : dry;
    const prop = choose(pool, dice, last);
    last = prop.id;
    const angle = ((spot.angle + (dice() - 0.5) * 8) * Math.PI) / 180;
    const away = spot.away * room * mix(0.95, 1.08, dice());
    // a lamp stays taller than a footstool even when both stand in a tall place
    const own = Math.min(1, Math.max(0.6, prop.size[1] / tallest));
    return {
      key: `${i}-${prop.id}`,
      id: prop.id,
      at: [Math.sin(angle) * away, 0, Math.cos(angle) * away],
      yaw: spot.angle - 180 + (dice() - 0.5) * 50,
      height: mix(spot.tall[0], spot.tall[1], dice()) * (wantsBig ? own : 1),
    };
  });
}

const LATEST_MS = 1800;
/**
 * How a thing moves by itself: a lamp sways, water ripples. Some have nothing that could move. `key` is another one for each of them:
 * two lamps next to each other are late by different times, otherwise they would nod like soldiers.
 */
export function ownLife(clips: Record<string, number>, key: string): { clip?: string; late?: number } {
  return 'idle' in clips ? { clip: 'idle', late: Math.round(seeded(key)() * LATEST_MS) } : {};
}
