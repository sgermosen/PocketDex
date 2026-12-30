/** What the dream pots do, which seeds there are, and the one kind thing that comes next. Pure. */
import type { Clock, GameContent, ItemDef, PlayerState, Pot, Species } from '@game/core';
import { glowUpCheck } from '@game/core';

export interface PotNow {
  id: number;
  state: 'empty' | 'growing' | 'ready';
  /** Metres that are missing. */
  left: number;
  /** 0-1 of the way. */
  share: number;
}
export const potNow = ({ id, seed }: Pot): PotNow => {
  if (!seed) return { id, state: 'empty', left: 0, share: 0 };
  const left = Math.max(0, Math.ceil(seed.meters - seed.walked));
  // the rules decide with the metres themselves, not with the rounded ones
  if (seed.walked >= seed.meters) return { id, state: 'ready', left: 0, share: 1 };
  return { id, state: 'growing', left: Math.max(1, left), share: Math.max(0, seed.walked / seed.meters) };
};
export const potsOf = ({ pots }: Pick<PlayerState, 'pots'>): PotNow[] => pots.map(potNow);

export type Seed =
  | { kind: 'named'; id: string; species: Species; meters: number }
  | { kind: 'mystery'; item: ItemDef; count: number; meters: number; species: Species[] };
export const keyOf = (seed: Seed): string => (seed.kind === 'named' ? `seed-${seed.id}` : seed.item.id);

/** Everything that can be planted, those with a name first. Whoever is not known to this version of the game is left out. */
export function seedsOf({ bag, seedBox }: Pick<PlayerState, 'bag' | 'seedBox'>, content: GameContent): Seed[] {
  const named = seedBox.flatMap(({ id, speciesId, meters }): Seed[] => {
    const species = content.speciesById.get(speciesId);
    return species ? [{ kind: 'named', id, species, meters }] : [];
  });
  const mystery = content.items.flatMap((item): Seed[] => {
    const count = bag[item.id] ?? 0;
    const { effect } = item;
    if (count <= 0 || effect.type !== 'seed') return [];
    const pool = content.seedPools.find(({ id }) => id === effect.pool)?.species ?? [];
    const species = known(pool, content);
    return species.length ? [{ kind: 'mystery', item, count, meters: effect.meters, species }] : [];
  });
  return [...named, ...mystery];
}
const known = (ids: readonly string[], content: GameContent): Species[] =>
  ids.flatMap((id) => content.speciesById.get(id) ?? []);

/** Everybody who may be asleep in this pot. The one that it really is stays a secret of the pot. */
export const sleepersIn = ({ seed }: Pot, content: GameContent): Species[] => (seed ? known(seed.pool, content) : []);

export type Step =
  | { do: 'open'; pot: number }
  | { do: 'glowUp'; uid: string }
  | { do: 'plant'; pot: number }
  | { do: 'care'; uid: string }
  | { do: 'walk' };

/** The first that fits. None of them has to be done, and none of them is refused by the rules. */
export function nextStep(player: PlayerState, content: GameContent, clock: Clock): Step {
  const pots = potsOf(player);
  const ready = pots.find(({ state }) => state === 'ready');
  if (ready) return { do: 'open', pot: ready.id };

  const friends = Object.values(player.creatures)
    .filter(({ speciesId }) => content.speciesById.has(speciesId))
    .sort((a, b) => b.metAt - a.metAt || (a.uid < b.uid ? -1 : 1));
  // "with somebody" can be started by everybody, so it counts as ready
  const glows = friends.find((friend) => {
    const check = glowUpCheck(player, friend, content, clock, true);
    return check?.ready && content.speciesById.has(check.glowUp.to);
  });
  if (glows) return { do: 'glowUp', uid: glows.uid };

  const empty = pots.find(({ state }) => state === 'empty');
  if (empty && seedsOf(player, content).length) return { do: 'plant', pot: empty.id };

  const known = new Set(friends.map(({ uid }) => uid));
  const closest = [player.buddy, player.team[0], friends[0]?.uid].find((uid) => uid && known.has(uid));
  return closest ? { do: 'care', uid: closest } : { do: 'walk' };
}
