/** Everybody who lives in the garden: in which order they stand, who stays for sure, and what a goodbye brings. Pure. */
import type { Creature, GameContent, PlayerState, RealmId, Species } from '@game/core';
import { BALANCE, FESTIVAL_REALM } from '@game/core';

export type Order = 'newest' | 'name' | 'globe';
export interface Friend {
  creature: Creature;
  species: Species;
  /** The one that the family calls it by. */
  name: string;
}
type Home = Pick<PlayerState, 'creatures'>;

/** Whoever this version of the game does not know is not shown, and nothing happens to it. */
export function friendOf(player: Home, content: GameContent, uid: string): Friend | null {
  const creature = Object.hasOwn(player.creatures, uid) ? player.creatures[uid] : undefined;
  const species = creature && content.speciesById.get(creature.speciesId);
  return species ? { creature, species, name: creature.nickname ?? species.name } : null;
}

export function sorted(player: Home, content: GameContent, by: Order, locale: string): Friend[] {
  const all = Object.keys(player.creatures).flatMap((uid) => friendOf(player, content, uid) ?? []);
  const newest = (a: Friend, b: Friend): number =>
    b.creature.metAt - a.creature.metAt || (a.creature.uid < b.creature.uid ? -1 : 1);
  if (by === 'newest') return all.sort(newest);
  if (by === 'name') {
    // one for all of them: localeCompare may build a new one for every pair, and families have hundreds of friends
    const { compare } = new Intl.Collator(locale);
    return all.sort((a, b) => compare(a.name, b.name) || newest(a, b));
  }
  // festival friends belong to no globe: they come last
  const globes = new Map(content.realms.map(({ id, order }) => [id, order]));
  const page = new Map(content.species.map(({ id }, i) => [id, i]));
  const globe = ({ species }: Friend): number => globes.get(species.realm) ?? globes.size + 1;
  return all.sort((a, b) => globe(a) - globe(b) || page.get(a.species.id)! - page.get(b.species.id)! || newest(a, b));
}

/** A line of the list: the name of a globe, or as many friends as fit beside each other. */
export type Line = { key: string; globe: RealmId } | { key: string; friends: Friend[] };
export function linesOf(friends: readonly Friend[], columns: number, by: Order): Line[] {
  const lines: Line[] = [];
  let globe: RealmId | null = null;
  for (const friend of friends) {
    const last = lines.at(-1);
    if (by === 'globe' && friend.species.realm !== globe) {
      globe = friend.species.realm;
      lines.push({ key: `globe-${globe}`, globe }, { key: friend.creature.uid, friends: [friend] });
    } else if (last && 'friends' in last && last.friends.length < columns) last.friends.push(friend);
    else lines.push({ key: friend.creature.uid, friends: [friend] });
  }
  return lines;
}
export const isFestival = (globe: RealmId): boolean => globe === FESTIVAL_REALM;

export type Tie = 'favourite' | 'buddy' | 'team';
/** Why this friend stays here for sure. The same three reasons as in the rules. */
export function keeps({ creatures, buddy, team }: Pick<PlayerState, 'creatures' | 'buddy' | 'team'>, uid: string) {
  const tie: Tie | null =
    buddy === uid ? 'buddy' : team.includes(uid) ? 'team' : creatures[uid]?.favourite ? 'favourite' : null;
  return tie;
}

/** The thread that they leave behind, as the rules count it. */
export function threadFor(player: Home, content: GameContent, uids: readonly string[]): number {
  const { releaseThread, releasePerLevel } = BALANCE.creature;
  return [...new Set(uids)].reduce((sum, uid) => {
    const friend = friendOf(player, content, uid);
    return friend ? sum + releaseThread[friend.species.rarity] + (friend.creature.level - 1) * releasePerLevel : sum;
  }, 0);
}

const PHOTO = 7;
/** Whom everybody sees first on the family photo: the same order as in the 3D garden, which has more room. */
export function inFrontOf(
  player: Pick<PlayerState, 'creatures' | 'buddy' | 'team'>,
  content: GameContent,
  most = PHOTO,
): Friend[] {
  const { buddy, team } = player;
  const newest = sorted(player, content, 'newest', 'en').map(({ creature }) => creature.uid);
  const loved = newest.filter((uid) => player.creatures[uid]!.favourite);
  const uids = new Set([buddy ?? '', ...team, newest[0] ?? '', ...loved, ...newest]);
  return [...uids].flatMap((uid) => friendOf(player, content, uid) ?? []).slice(0, most);
}
