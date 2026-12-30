/**
 * The rules run on the server, and four people move at the same time: what comes from there, as steps that a phone can show. Pure.
 */
import type { GameContent, Match, MatchEvent } from '@game/core';
import type { Beat, View } from '../beats.ts';
import { beatsOf, guestKey, viewOf } from '../beats.ts';
import { split } from './room.ts';

/** More than this behind the others: the rest is thrown away, and the table is as it is now. */
export const BEHIND_MS = 4_000;

export interface News {
  /** Goes one after the other, as when somebody plays alone. */
  beats: Beat[];
  /** Lanes that have cheered beside, each as often as it did. */
  cheered: number[];
  /** Somebody else has moved a guest so much that it sits down: whoever was cheering for it at this moment is free again. */
  moved: boolean;
  /** true = nothing fits together any more, for example after a tunnel: show the newest picture. */
  jump: boolean;
}
const NOTHING: News = { beats: [], cheered: [], moved: false, jump: false };

export function newsOf(
  before: Match,
  events: readonly MatchEvent[],
  after: Match,
  lane: number,
  content: Pick<GameContent, 'speciesById'>,
  known: boolean,
): News {
  // the same once more: a line that was away for a blink
  if (after.log === before.log && after.status === before.status) return NOTHING;
  if (after.log !== before.log + 1) return { ...NOTHING, jump: true };
  const { show, aside } = split(events, lane);
  const mine = events.some((one) => 'lane' in one && one.lane === lane);
  return {
    beats: show.length ? beatsOf(before, show, after, lane, (id) => content.speciesById.get(id)?.trick.id, known) : [],
    cheered: aside.flatMap((one) => (one.type === 'hit' && one.by === 'team' ? [one.lane] : [])),
    moved: !mine && events.some((one) => one.type === 'foe.next' || one.type === 'end'),
    jump: false,
  };
}

/** How far the ribbon of every guest has rolled in already, by its key. */
export type Low = Readonly<Record<string, number>>;
/** A cheer of somebody else is seen at once, whatever is still being shown. */
export function lower(low: Low, match: Match): Low {
  const foe = match.foes[match.foe]!;
  const next: Record<string, number> = { ...low, [guestKey(foe.key)]: foe.courage / foe.courageMax };
  // whoever sits already has nothing left to roll in
  for (const one of match.foes) if (one.resting) next[guestKey(one.key)] = 0;
  return next;
}
/** An older beat cannot fill a ribbon again. */
export function sunk(view: View, low: Low): View {
  const courage = { ...view.courage };
  for (const [key, share] of Object.entries(low)) if ((courage[key] ?? 1) > share) courage[key] = share;
  return { ...view, courage };
}

export const lasts = (beats: readonly Beat[]): number => beats.reduce((sum, { ms }) => sum + ms, 0);
export const nowOf = (match: Match, lane: number): View => viewOf(match, lane);
