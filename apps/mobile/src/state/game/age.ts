/**
 * Is this app too old? Pure. A family keeps an app for a year, while the server gets new creatures and rules every few weeks. The very first
 * version has to know the answer already, because nobody can teach it to an app that is out.
 */
import type { AppClient, GameContent, LiveConfig, PlayerState } from '@game/core';
import { isOlder, SCHEMA_VERSION } from '@game/core';

/**
 * Has the server a player whom nobody can play here? Only a save in a newer form, the globe where the player stands, a friend, and somebody
 * who grows in a pot. Things, clothes, quests and globes that are asleep stay under their names until an update brings them to light: on the
 * day of a release the server gives them to everybody, and the next morning every app would be too old.
 */
export function foreign(
  { speciesById, realmById }: Pick<GameContent, 'speciesById' | 'realmById'>,
  state: PlayerState,
): boolean {
  // first, because in a newer form everything else may look different
  if (!(state.schema <= SCHEMA_VERSION)) return true;
  const friends = [...Object.values(state.creatures), ...state.pots.flatMap(({ seed }) => seed ?? [])];
  return !realmById.has(state.realm) || friends.some(({ speciesId }) => !speciesById.has(speciesId));
}

/** fresh = nothing to say. newer = there is one, and nobody has to hurry. old = our server does not take anything from this one any more. */
export type Age = 'fresh' | 'newer' | 'old';

/** refused = the server has said so, or its player is foreign. */
export function ageOf({ platform, version }: AppClient, { apps }: Pick<LiveConfig, 'apps'>, refused: boolean): Age {
  const { newest = '', oldest = '' } = apps[platform] ?? {};
  if (refused || isOlder(version, oldest)) return 'old';
  return isOlder(version, newest) ? 'newer' : 'fresh';
}
