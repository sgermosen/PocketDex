/** Who sits at the table, and who came along with them. Pure. */
import type { GameContent, Match, PartyMember } from '@game/core';
import type { StageCreature } from '../../../contracts/stage.ts';
import type { Friend } from '../people.ts';
import { onStage } from '../people.ts';

/** Me first, so that everybody has the own chair at the same place. The others as they have come. */
export const seated = (members: readonly PartyMember[], me: string | null): PartyMember[] => [
  ...members.filter(({ playerId }) => playerId === me),
  ...members.filter(({ playerId }) => playerId !== me),
];

/** Friends of two players may have the same uid. On the stage nobody else has this key. */
export const keyOf = (playerId: string, uid: string): string => `${playerId}:${uid}`;

export interface Beside {
  playerId: string;
  lane: number;
  /** Who cheers for them at the moment. With the name of its kind in the language of this phone: how a family calls it is its own matter. */
  friend: Friend;
  rests: boolean;
}

/** The friends on the rugs of everybody else, in the order of the lanes. A kind that this version does not know yet is left out. */
export function beside(match: Match, own: number, content: Pick<GameContent, 'speciesById'>): Beside[] {
  return match.lanes.flatMap(({ playerId, team, active, phase }, lane) => {
    const fighter = team[active];
    const species = fighter && content.speciesById.get(fighter.speciesId);
    if (lane === own || !species) return [];
    const { key, level } = fighter;
    const friend: Friend = {
      uid: keyOf(playerId, key),
      species,
      name: species.name,
      level,
      prismatic: false,
      size: 'normal',
    };
    return [{ playerId, lane, friend, rests: phase === 'out' }];
  });
}

/** The own friend in front, the others watch from their cushions. */
export const onRugs = (own: Friend | undefined, others: readonly Beside[]): StageCreature[] => [
  ...(own ? [onStage(own)] : []),
  ...others.map(({ friend }) => onStage(friend)),
];
