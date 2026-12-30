/** Rewards in words, and the rules for typing them into a form. */

import { content, FESTIVAL_GIVES } from '@game/content';
import type { Grant } from '@game/core';
import { BALANCE } from '@game/core';
import { distance, number, plural } from './format.ts';
import { cosmeticName, itemName, speciesName } from './names.ts';

export function describeGrant(grant: Grant): string {
  switch (grant.type) {
    case 'item':
      // Non-breaking spaces, so that no line ends between the number and the thing.
      return `${number(grant.qty)}\u00a0×\u00a0${itemName(grant.id, grant.qty)}`;
    case 'buttons':
      return plural(grant.amount, 'button');
    case 'thread':
      return `${number(grant.amount)} thread`;
    case 'light':
      return `${number(grant.amount)} Light`;
    case 'xp':
      return `${number(grant.amount)} experience`;
    case 'cosmetic':
      return cosmeticName(grant.id);
    case 'creature':
      return `${speciesName(grant.speciesId)} joins`;
    case 'meet':
      return `${speciesName(grant.speciesId)} waits to be met`;
    case 'seed':
      return `Dream seed with ${speciesName(grant.speciesId)} (${distance(grant.meters)})`;
    case 'pot':
      return 'One more dream pot';
    case 'pass':
      return `Keeper Pass, ${plural(grant.days, 'day')}`;
  }
}

export const describeGrants = (grants: readonly Grant[]): string => grants.map(describeGrant).join(', ');

export type GrantType = Grant['type'];

export const GRANT_TYPES: ReadonlyArray<{ value: GrantType; label: string }> = [
  { value: 'item', label: 'Item' },
  { value: 'buttons', label: 'Buttons' },
  { value: 'thread', label: 'Thread' },
  { value: 'light', label: 'Light' },
  { value: 'xp', label: 'Experience' },
  { value: 'cosmetic', label: 'Outfit or look' },
  { value: 'creature', label: 'Creature joins' },
  { value: 'meet', label: 'Creature to meet' },
  { value: 'seed', label: 'Dream seed' },
  { value: 'pot', label: 'Dream pot' },
  { value: 'pass', label: 'Keeper Pass' },
];

/** For the quests of a festival. The check refuses everything for which two people of the team have to agree. */
export const FESTIVAL_REWARDS = GRANT_TYPES.filter(({ value }) => FESTIVAL_GIVES.has(value));

/** What a new line starts with. Ids are empty, so that nobody gives something by accident. */
export function emptyGrant(type: GrantType): Grant {
  switch (type) {
    case 'item':
      return { type, id: '', qty: 1 };
    case 'cosmetic':
      return { type, id: '' };
    case 'creature':
    case 'meet':
      return { type, speciesId: '' };
    case 'seed':
      return { type, speciesId: '', meters: 1500 };
    case 'pot':
      return { type };
    case 'pass':
      return { type, days: 30 };
    default:
      return { type, amount: 100 };
  }
}

const MAX = BALANCE.limits.grantMax;
const countProblem = (value: number): string | undefined => {
  if (!Number.isInteger(value) || value <= 0) return 'Enter a whole number above zero.';
  return value > MAX ? `At most ${number(MAX)} at once.` : undefined;
};

/** The first thing that is missing or wrong, or undefined when the line is complete. */
export function grantProblem(grant: Grant): string | undefined {
  switch (grant.type) {
    case 'item':
      if (!content.itemById.has(grant.id)) return 'Choose an item.';
      return countProblem(grant.qty);
    case 'cosmetic':
      return content.cosmeticById.has(grant.id) ? undefined : 'Choose an outfit or look.';
    case 'creature':
    case 'meet':
      return content.speciesById.has(grant.speciesId) ? undefined : 'Choose a creature.';
    case 'seed':
      if (!content.speciesById.has(grant.speciesId)) return 'Choose a creature.';
      return countProblem(grant.meters);
    case 'pot':
      return undefined;
    case 'pass':
      return countProblem(grant.days);
    default:
      return countProblem(grant.amount);
  }
}
