import type { GameEvent } from '@game/core';
import type { ScreenId } from '../contracts/nav.ts';

const isOver = ({ type }: GameEvent): boolean => type === 'outing.sunset' || type === 'outing.ended';
/** The sun has set, or everybody is at home: nobody has to be told any more that it is getting low. */
export const eveningIsOver = (events: readonly GameEvent[]): boolean => events.some(isOver);

/**
 * What waits until this screen is over. The welcome shows the page of the first friend with its sound, and then this friend walks beside the
 * keeper: whoever hears on the first walk that it moves in thinks of somebody else.
 */
export const waitsAfter = (screen: ScreenId, events: readonly GameEvent[]): GameEvent[] =>
  events.filter(({ type }) => screen !== 'welcome' || type !== 'creature.joined');

/** What has happened while nobody could be told, without what the later part of it has overtaken. */
export function stillNews(events: readonly GameEvent[]): GameEvent[] {
  const last = events.findLastIndex(isOver);
  return events.filter(({ type }, i) => i > last || type !== 'outing.dusk');
}
