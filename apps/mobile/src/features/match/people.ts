/** Everybody at the table as a child knows them: with the name that the family gave. The engine only carries ids. */
import type { ElementId, GameContent, PlayerState, SizeClass, Species } from '@game/core';
import { charmEffect } from '@game/core';
import type { StageCreature } from '../../contracts/stage.ts';
import { guestKey } from './beats.ts';

export interface Friend {
  uid: string;
  species: Species;
  name: string;
  level: number;
  prismatic: boolean;
  size: SizeClass;
}

/** null = somebody whom this version of the game does not know yet. */
export function friendOf(uid: string, player: PlayerState, content: GameContent): Friend | null {
  const one = player.creatures[uid];
  const species = one && content.speciesById.get(one.speciesId);
  if (!species) return null;
  const { level, prismatic, size, nickname } = one;
  return { uid, species, name: nickname ?? species.name, level, prismatic, size };
}
export const friendsOf = (uids: readonly string[], player: PlayerState, content: GameContent): Friend[] =>
  uids.flatMap((uid) => friendOf(uid, player, content) ?? []);

export const onStage = ({ uid, species, prismatic, size }: Friend): StageCreature => ({
  key: uid,
  speciesId: species.id,
  prismatic,
  size,
});
export const guestOnStage = (index: number, speciesId: string): StageCreature => ({ key: guestKey(index), speciesId });

/** The sign beside somebody, never without its picture: a heart in a ring, or a small cloud. */
export const SIGN = { soft: 'soft-spot', prickly: 'cloud', plain: null } as const;
export const signOf = (by: ElementId, target: ElementId) => SIGN[charmEffect(by, target)];
