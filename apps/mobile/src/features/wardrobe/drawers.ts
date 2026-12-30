/**
 * What lies in the drawers of the wardrobe, what is worn, where the sleeping things wait, and what the dice do. Pure.
 * What only a purse can open is not known here until it is owned: no child is shown it.
 */
import type {
  AvatarLook,
  CosmeticDef,
  CosmeticId,
  CosmeticSlot,
  EventDef,
  GameContent,
  Grant,
  PlayerState,
  RealmDef,
  StageDef,
} from '@game/core';
import { COSMETIC_SLOTS, Rng } from '@game/core';
import { rollLook } from '../../ui/game/look.ts';

export type Origin =
  | { kind: 'stall' }
  | { kind: 'level'; level: number }
  | { kind: 'stage'; realm: RealmDef; stage: StageDef }
  | { kind: 'festival'; event: EventDef };

export type DrawerId = 'me' | CosmeticSlot;

export interface Thing {
  look: CosmeticDef;
  /** worn = on the keeper, owned = in the drawer, asleep = still waits somewhere. */
  state: 'worn' | 'owned' | 'asleep';
  /** Where it waits. null = nobody has to look for it. */
  origin: Origin | null;
}

/** Everything that is worn at the same time, by drawer. */
export type Worn = Readonly<PlayerState['wardrobe']['equipped']>;
/** What goes on, by drawer. null = it comes off. */
export type Dress = Partial<Record<CosmeticSlot, CosmeticId | null>>;
type Wardrobe = Pick<PlayerState, 'wardrobe'>;

/** Nobody walks without a lantern, a ribbon and a glass: with nothing chosen it is the one that everybody has. */
const ALWAYS: Partial<Record<CosmeticSlot, CosmeticId>> = {
  lantern: 'lantern-classic',
  ribbon: 'ribbon-silver',
  globe: 'globe-classic',
};
/** A second touch takes it off again. */
export const comesOff = (slot: CosmeticSlot): boolean => !ALWAYS[slot];

export const wornIn = (slot: CosmeticSlot, player: Wardrobe): CosmeticId | null =>
  player.wardrobe.equipped[slot] ?? ALWAYS[slot] ?? null;

const gives = (grants: readonly Grant[] | undefined, id: CosmeticId): boolean =>
  grants?.some((grant) => grant.type === 'cosmetic' && grant.id === id) ?? false;

/** Where a look comes from. null = everybody begins with it, it only exists for real money, or nobody knows. */
export function originOf(look: CosmeticDef, content: GameContent): Origin | null {
  if (look.source === 'level') return look.unlockLevel ? { kind: 'level', level: look.unlockLevel } : null;
  if (look.source === 'stage') {
    for (const realm of content.realms)
      for (const stage of realm.stages)
        if (gives(stage.rewards, look.id) || gives(stage.bonusRewards, look.id)) return { kind: 'stage', realm, stage };
    return null;
  }
  if (look.source === 'event') {
    const event = content.events.find(({ quests }) => quests.some(({ rewards }) => gives(rewards, look.id)));
    return event ? { kind: 'festival', event } : null;
  }
  const offer = content.offers.find(({ price, grants }) => price.currency === 'buttons' && gives(grants, look.id));
  if (!offer) return null;
  if (!offer.eventId) return { kind: 'stall' };
  const event = content.eventById.get(offer.eventId);
  return event ? { kind: 'festival', event } : null;
}

/** What is there first, then what still sleeps, both in the order of the content. */
export function drawerOf(slot: CosmeticSlot, player: Wardrobe, content: GameContent): Thing[] {
  const owned = new Set(player.wardrobe.owned);
  const worn = wornIn(slot, player);
  const things = content.cosmetics
    .filter((look) => look.slot === slot)
    .flatMap((look): Thing[] => {
      const origin = originOf(look, content);
      if (!owned.has(look.id)) return origin ? [{ look, state: 'asleep', origin }] : [];
      return [{ look, state: look.id === worn ? 'worn' : 'owned', origin }];
    });
  return [...things.filter(({ state }) => state !== 'asleep'), ...things.filter(({ state }) => state === 'asleep')];
}

/** The order from when the drawer was opened, with what is true now. What has arrived meanwhile lies at the end. */
export function inOrder(things: readonly Thing[], order: readonly CosmeticId[]): Thing[] {
  const place = (thing: Thing): number => {
    const at = order.indexOf(thing.look.id);
    return at < 0 ? order.length : at;
  };
  return [...things].sort((a, b) => place(a) - place(b));
}

/** What the keeper wears where everybody can see it. Footprints and glass belong to the walk, a ribbon to the hand. */
export const DRESSED = ['hat', 'outfit', 'pack', 'lantern'] as const satisfies readonly CosmeticSlot[];

/** Everything that can be put on in this drawer; null = nothing at all. */
function choicesIn(slot: CosmeticSlot, player: Wardrobe, content: GameContent): Array<CosmeticId | null> {
  const owned = new Set(player.wardrobe.owned);
  const things = content.cosmetics.filter((look) => look.slot === slot && owned.has(look.id)).map(({ id }) => id);
  return comesOff(slot) ? [null, ...things] : things;
}

/** The drawers that the dice open. What somebody wears from a newer version of the app stays on: nobody could bring it back. */
export const rolledIn = (player: Wardrobe, content: GameContent) =>
  DRESSED.filter((slot) => {
    const id = player.wardrobe.equipped[slot];
    return !id || content.cosmeticById.has(id);
  });

/** With one lantern and an empty drawer the dice would do nothing: then there are none. */
export const canDressUp = (player: Wardrobe, content: GameContent): boolean =>
  rolledIn(player, content).some((slot) => choicesIn(slot, player, content).length > 1);

/** The drawer that is open at the beginning: one in which something can be done. A new keeper begins with itself. */
export const firstDrawer = (player: Wardrobe, content: GameContent): DrawerId =>
  COSMETIC_SLOTS.find((slot) => choicesIn(slot, player, content).length > 1) ?? 'me';

/** The dice: one owned thing or nothing from each drawer, and always something else than now. */
export function dressUp(player: Wardrobe, content: GameContent, seed: number): Dress {
  const rng = new Rng(seed);
  const drawers = rolledIn(player, content).map((slot) => ({ slot, choices: choicesIn(slot, player, content) }));
  const several = drawers.filter(({ choices }) => choices.length > 1);
  const other = several.length ? rng.pick(several).slot : null;
  return Object.fromEntries(
    drawers.flatMap(({ slot, choices }) => {
      const offered = slot === other ? choices.filter((id) => id !== wornIn(slot, player)) : choices;
      return offered.length ? [[slot, rng.pick(offered)]] : [];
    }),
  );
}

/** The dice in "Me": other hair, another hair colour, another favourite colour. Body, skin and helpers are the person. */
export function surprise(look: AvatarLook, seed: number): AvatarLook {
  const rng = new Rng(seed);
  return rollLook(look, () => rng.next());
}

/** `worn` with these things put on, or with null taken off. The same object when nothing changes: the figure is not built again. */
export function wear(worn: Worn, dress: Dress): Worn {
  const next = { ...worn };
  for (const slot of COSMETIC_SLOTS) {
    const id = dress[slot];
    if (id) next[slot] = id;
    else if (id === null) delete next[slot];
  }
  return COSMETIC_SLOTS.some((slot) => next[slot] !== worn[slot]) ? next : worn;
}
