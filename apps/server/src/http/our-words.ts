/** Ids of our own content. The privacy guard lets them pass, even when a creature is called "street-musician". */
import type { GameContent } from '@game/core';
import type { KnownWord } from './privacy.ts';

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

/**
 * In a save every creature has a made-up id like "75-148po6s", and sooner or later chance writes "lat" or "geo". One
 * such id would refuse the whole save of a guest.
 */
const isCreature = (key: string, path: string): boolean =>
  /(^|\.)creatures$/.test(path) && /^[0-9a-z]+-[0-9a-z]+$/.test(key);

/** Knows plain ids and those with a group in front or a run behind, such as "bought:street-lamp" or "city-lights:2026". */
export function ourWords(content: () => GameContent): KnownWord {
  let of: GameContent | undefined;
  let ids = new Set<string>();
  return (key, path) => {
    const now = content();
    if (now !== of) {
      of = now;
      ids = idsOf(now);
    }
    return ids.has(key) || key.split(':').some((part) => ids.has(part)) || isCreature(key, path);
  };
}
