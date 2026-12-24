/** Ids of our own content. The privacy guard lets them pass, even when a creature is called "street-musician". */
import type { GameContent } from '@game/core';

const idsOf = (c: GameContent): Set<string> =>
  new Set([
    ...c.speciesById.keys(),
    ...c.itemById.keys(),
    ...c.cosmeticById.keys(),
    ...c.allOffersById.keys(),
    ...c.questById.keys(),
    ...c.events.map((e) => e.id),
    ...c.realms.flatMap((r) => [r.id, ...r.stages.map((s) => s.id)]),
  ]);

/** Knows plain ids and those with a group in front or a run behind, such as "bought:street-lamp" or "city-lights:2026". */
export function ourWords(content: () => GameContent): (key: string) => boolean {
  let of: GameContent | undefined;
  let ids = new Set<string>();
  return (key) => {
    const now = content();
    if (now !== of) {
      of = now;
      ids = idsOf(now);
    }
    return ids.has(key) || key.split(':').some((part) => ids.has(part));
  };
}
