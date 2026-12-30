import type { GameEvent } from '@game/core';

const isOver = ({ type }: GameEvent): boolean => type === 'outing.sunset' || type === 'outing.ended';
/** The sun has set, or everybody is at home: nobody has to be told any more that it is getting low. */
export const eveningIsOver = (events: readonly GameEvent[]): boolean => events.some(isOver);

/** What has happened while nobody could be told, without what the later part of it has overtaken. */
export function stillNews(events: readonly GameEvent[]): GameEvent[] {
  const last = events.findLastIndex(isOver);
  return events.filter(({ type }, i) => i > last || type !== 'outing.dusk');
}
