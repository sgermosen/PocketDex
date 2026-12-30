/**
 * What people have already. A save, a trade, a receipt and a picture know a friend, a look or a stage by its id and by nothing
 * else, so the ids of a published version stay for ever. A name may change whenever there is a reason: the id stays the old one.
 */
import type { RawContent } from '@game/core';
import type { ContentProblem } from './validate.ts';

/** Everything that a save remembers, by kind. The stages of a globe are counted, so their order belongs to them. */
export type Ids = Record<string, string[]>;
const GLOBE = 'globe ';

const list = (things: ReadonlyArray<{ id: string }>): string[] => things.map((x) => x.id);

export const idsOf = (raw: RawContent): Ids => ({
  creature: list(raw.species),
  item: list(raw.items),
  cosmetic: list(raw.cosmetics),
  offer: list(raw.offers),
  quest: list([...raw.quests, ...raw.events.flatMap((e) => e.quests)]),
  festival: list(raw.events),
  ...Object.fromEntries(raw.realms.map((r) => [`${GLOBE}${r.id}`, list(r.stages)])),
});

/** Compares with the ids of a published version. Whatever is new is welcome, whatever is gone is an error. */
export function goneIds(raw: RawContent, released: Ids): ContentProblem[] {
  const now = idsOf(raw);
  const error = (where: string, message: string): ContentProblem => ({ level: 'error', where, message });
  return Object.entries(released).flatMap(([kind, ids]) => {
    if (kind.startsWith(GLOBE))
      return now[kind]?.join() === ids.join()
        ? []
        : [error(kind, `people stand on its stages: ${ids.join(', ')}. None may come, go or change places`)];
    const known = new Set(now[kind]);
    return ids
      .filter((id) => !known.has(id))
      .map((id) => error(`${kind} ${id}`, 'is gone, but people have it. A name may change, an id never does'));
  });
}
