/** What is in the bag, sorted by what it is good for: a child looks for something for the rain, not for a kind of item. */
import type { GameContent, ItemDef, ItemKind, NamedSeed, PlayerState } from '@game/core';
import type { IconName } from '../../ui/icons/names.ts';

export type PocketId = 'lantern' | 'walk' | 'rainy' | 'treats' | 'seeds' | 'keepsakes';
export const POCKETS: ReadonlyArray<{ id: PocketId; icon: IconName }> = [
  { id: 'lantern', icon: 'lantern' },
  { id: 'walk', icon: 'steps' },
  { id: 'rainy', icon: 'umbrella' },
  { id: 'treats', icon: 'treats' },
  { id: 'seeds', icon: 'pot' },
  { id: 'keepsakes', icon: 'star-button' },
];
/** A new kind of item does not compile before it has a pocket. */
export const POCKET_OF: Record<ItemKind, PocketId> = {
  light: 'lantern',
  chime: 'walk',
  boost: 'walk',
  finder: 'walk',
  ride: 'rainy',
  gate: 'rainy',
  memory: 'rainy',
  treat: 'treats',
  seed: 'seeds',
  glowup: 'keepsakes',
};

/** Either an item, or a seed of which everybody knows who is asleep inside. */
export type Thing =
  | { key: string; count: number; item: ItemDef; seed?: never }
  | { key: string; count: number; seed: NamedSeed; item?: never };
export interface Pocket {
  id: PocketId;
  icon: IconName;
  things: Thing[];
}

/** Pockets with something inside. The things keep the order of the content, so that everything lies where it lay yesterday. */
export function pocketsOf({ bag, seedBox }: Pick<PlayerState, 'bag' | 'seedBox'>, content: GameContent): Pocket[] {
  const things = new Map<PocketId, Thing[]>(POCKETS.map(({ id }) => [id, []]));
  for (const item of content.items) {
    const count = bag[item.id] ?? 0;
    if (count > 0) things.get(POCKET_OF[item.kind])?.push({ key: item.id, item, count });
  }
  // somebody whom this version of the game does not know yet waits for the next one
  for (const seed of seedBox)
    if (content.speciesById.has(seed.speciesId)) things.get('seeds')?.push({ key: `seed:${seed.id}`, seed, count: 1 });
  return POCKETS.map((pocket) => ({ ...pocket, things: things.get(pocket.id) ?? [] })).filter(
    (pocket) => pocket.things.length > 0,
  );
}
