/** Who was found on this walk, and who sits at the fire. Pure. */
import type { Creature, GameContent, Outing, PlayerState, SizeClass, Species } from '@game/core';
import type { StageCreature } from '../../contracts/stage.ts';

export interface Met {
  species: Species;
  prismatic: boolean;
  size: SizeClass;
}

/** As many as find a place around the fire. */
const SEATS = 10;

/** The one of this kind that came along today. A sparkling one is who everybody remembers. */
function cameToday(speciesId: string, since: number, creatures: PlayerState['creatures']): Creature | undefined {
  return Object.values(creatures)
    .filter((one) => one.speciesId === speciesId && one.metAt >= since)
    .sort((a, b) => Number(b.prismatic) - Number(a.prismatic) || b.metAt - a.metAt)[0];
}

/** Everybody who was found on this walk, each kind once, and as it really looks. */
export function metOn(
  walk: Pick<Outing, 'startedAt' | 'purified'>,
  creatures: PlayerState['creatures'],
  { speciesById }: Pick<GameContent, 'speciesById'>,
): Met[] {
  return [...new Set(walk.purified)].flatMap((id) => {
    const species = speciesById.get(id);
    if (!species) return [];
    // it may have been let go again already
    const { prismatic = false, size = 'normal' } = cameToday(id, walk.startedAt, creatures) ?? {};
    return [{ species, prismatic, size }];
  });
}

/** Everybody from today, then the buddy and the team. So nobody is ever alone at the fire. */
export function guestsOf(
  { outing, creatures, team, buddy }: Pick<PlayerState, 'outing' | 'creatures' | 'team' | 'buddy'>,
  content: Pick<GameContent, 'speciesById'>,
): StageCreature[] {
  const today = (outing ? metOn(outing, creatures, content) : []).map(({ species, prismatic, size }) => ({
    key: `today:${species.id}`,
    speciesId: species.id,
    prismatic,
    size,
  }));
  const own = [...new Set([buddy, ...team])].flatMap((uid) => {
    const one = uid ? creatures[uid] : undefined;
    if (!one || today.some(({ speciesId }) => speciesId === one.speciesId)) return [];
    return [{ key: one.uid, speciesId: one.speciesId, prismatic: one.prismatic, size: one.size }];
  });
  return [...today, ...own].slice(0, SEATS);
}

export interface Seat {
  x: number;
  y: number;
}
/** Half a ring, counted from the fire. As wide as the narrowest phone with a face at each end. */
const RING = { x: 122, y: 56, wide: 132 };
/** More of them would sit on each other's laps. */
export const MOST_SEATS = 5;
/** So large is a face. Few of them come closer. */
export const faceAt = (count: number): number => (count > 3 ? 60 : 74);
/** Painted, without the 3D picture: in front of the fire, side by side from the left to the right. Points from the foot of the fire. */
export const seatsFor = (count: number): Seat[] =>
  Array.from({ length: count }, (_, i) => {
    const x = count === 1 ? -RING.x : -RING.x + (2 * RING.x * i) / (count - 1);
    return { x, y: RING.y * Math.sqrt(1 - (x / RING.wide) ** 2) };
  });
