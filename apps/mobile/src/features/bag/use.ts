/** What can be done with a thing right now. The rules are asked, nothing happens. Pure. */
import type { Clock, Creature, GameContent, GameErrorCode, ItemDef, PlayerState, SpeciesId } from '@game/core';
import { currentStage, dayKey, execute, MINUTE, peekStage, rideGuests, targetOf } from '@game/core';
import { POCKET_OF } from './pockets.ts';

/** Why it stays in the bag for now. Each of them has one kind sentence. */
export type Why =
  | 'walk'
  /** Like 'walk' for whatever is made for a rainy day: the lantern has to be awake, and everybody can stay at home. */
  | 'home'
  /** No lantern wakes up now, not even on the sofa: in the quiet hours, after a full day, while the moon covers the sun. */
  | 'night'
  | 'fullDay'
  | 'eclipse'
  | 'full'
  | 'gate'
  | 'visitors'
  | 'running'
  | 'today'
  | 'sofa'
  | 'sleepy'
  | 'nobody'
  | 'keepsake'
  | 'gone'
  | 'later';
export type Step =
  | { do: 'use' }
  /** Somebody comes to visit, and the child says who. */
  | { do: 'choose'; guests: SpeciesId[] }
  /** Something large: a question first. */
  | { do: 'ask'; metres: number }
  | { do: 'feed'; uid: string }
  | { do: 'plant' }
  | { do: 'visit'; uid: string }
  | { do: 'wait'; why: Why };

/** The buddy, the team in its order, then whoever came last. */
export function friendsOf({ creatures, buddy, team }: PlayerState, content: GameContent): Creature[] {
  const order = [...(buddy ? [buddy] : []), ...team];
  const place = ({ uid }: Creature): number => {
    const at = order.indexOf(uid);
    return at < 0 ? order.length : at;
  };
  const turn = ({ uid }: Creature): number => Number.parseInt(uid.slice(1), 36) || 0;
  return Object.values(creatures)
    .filter(({ speciesId }) => content.speciesById.has(speciesId))
    .sort((a, b) => place(a) - place(b) || b.metAt - a.metAt || turn(b) - turn(a));
}

/** Own friends who love this treat, the closest one first. */
export const loversOf = (player: PlayerState, content: GameContent, treat: ItemDef): Creature[] =>
  friendsOf(player, content).filter(({ speciesId }) => content.speciesById.get(speciesId)?.treat === treat.id);
/** The friend for whose Glow-Up this keepsake was kept. */
export const ownerOf = (player: PlayerState, content: GameContent, keepsake: ItemDef): Creature | undefined =>
  friendsOf(player, content).find(({ speciesId }) => content.speciesById.get(speciesId)?.glowUp?.item === keepsake.id);

/** The metres that a key would open. */
export function openMetres(player: PlayerState, content: GameContent): number {
  const realm = content.realmById.get(player.realm);
  const stage = currentStage(player, content);
  if (!realm || !stage) return 0;
  const { goals } = peekStage(player, realm, stage);
  return stage.goals.reduce(
    (sum, goal, i) => sum + (goal.kind === 'walk' && (goals[i] ?? 0) < targetOf(goal) ? targetOf(goal) : 0),
    0,
  );
}

/** Whoever leaves the bag open over midnight sees the visitors of the new day: the rules turn the page before every command. */
function today(player: PlayerState, content: GameContent, clock: Clock): PlayerState {
  if (player.day.dayKey === dayKey(clock)) return player;
  const rolled = execute(player, { type: 'flag', key: 'ui:bag', value: 1 }, { ...clock, content });
  return rolled.ok ? rolled.state : player;
}

const RESTS: Partial<Record<GameErrorCode, Why>> = { quietHours: 'night', sleepy: 'fullDay', eclipse: 'eclipse' };
/** What has to come first. Nobody is sent to wake the lantern when the globe would only say good night. */
function whyAsleep(player: PlayerState, content: GameContent, item: ItemDef, clock: Clock): Why {
  const start = execute(player, { type: 'outing.start', together: true }, { ...clock, content });
  const rests = start.ok ? undefined : RESTS[start.error];
  return rests ?? (POCKET_OF[item.kind] === 'rainy' ? 'home' : 'walk');
}

function whyOf(item: ItemDef, code: GameErrorCode): Why {
  switch (code) {
    case 'notReady':
      return item.kind === 'light' ? 'full' : item.kind === 'gate' ? 'gate' : 'visitors';
    case 'busy':
      return 'running';
    case 'dailyCap':
      return 'today';
    case 'strollCap':
      return 'sofa';
    case 'sleepy':
      return 'sleepy';
    case 'notEnoughItems':
      return 'gone';
    default:
      return 'later';
  }
}

export function stepFor(player: PlayerState, content: GameContent, item: ItemDef, clock: Clock): Step {
  if (item.kind === 'treat') {
    const friend = loversOf(player, content, item)[0] ?? friendsOf(player, content)[0];
    return friend ? { do: 'feed', uid: friend.uid } : { do: 'wait', why: 'nobody' };
  }
  if (item.kind === 'seed') return { do: 'plant' };
  if (item.kind === 'glowup') {
    const friend = ownerOf(player, content, item);
    return friend ? { do: 'visit', uid: friend.uid } : { do: 'wait', why: 'keepsake' };
  }
  const answer = execute(player, { type: 'item.use', item: item.id }, { ...clock, content });
  if (!answer.ok) {
    const { error } = answer;
    return { do: 'wait', why: error === 'noOuting' ? whyAsleep(player, content, item, clock) : whyOf(item, error) };
  }
  if (item.effect.type === 'ride')
    return { do: 'choose', guests: rideGuests(content, today(player, content, clock), clock, item.effect.ring) };
  if (item.kind === 'gate') return { do: 'ask', metres: openMetres(player, content) };
  return { do: 'use' };
}

export interface Running {
  key: string;
  item: ItemDef;
  /** What is left of one of them, 0-1. Two at once begin with a full ribbon as well. */
  share: number;
  /** Goes on with the next walk. */
  resting: boolean;
}
/** Helpers that work at the moment, or that rest until the next walk. */
export function runningOf(
  { chime, finder, boosts }: Pick<PlayerState, 'chime' | 'finder' | 'boosts'>,
  content: GameContent,
  now: number,
): Running[] {
  const found: Running[] = [];
  const add = (one: { until: number; left?: number }, like: (item: ItemDef) => boolean): void => {
    const item = content.items.find(like);
    if (!item || !('minutes' in item.effect)) return;
    const resting = one.left !== undefined;
    const left = one.left ?? one.until - now;
    if (left <= 0) return;
    found.push({ key: item.id, item, share: Math.min(1, left / (item.effect.minutes * MINUTE)), resting });
  };
  if (chime) add(chime, ({ effect }) => effect.type === 'chime' && effect.element === chime.element);
  if (finder) add(finder, ({ effect }) => effect.type === 'finder');
  for (const boost of boosts) add(boost, ({ effect }) => effect.type === 'boost' && effect.stat === boost.stat);
  return found;
}
