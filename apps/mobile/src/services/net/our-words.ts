/**
 * Ids of our own content. They are names of fields in a save ("bag", "album"), and the privacy gate lets them pass even
 * when a creature is called "street-musician". The server knows the same exception.
 */
import { content as shipped } from '@game/content';
import type { GameContent } from '@game/core';

const idsOf = (c: GameContent): ReadonlySet<string> =>
  new Set([
    ...c.speciesById.keys(),
    ...c.itemById.keys(),
    ...c.cosmeticById.keys(),
    ...c.allOffersById.keys(),
    ...c.questById.keys(),
    ...c.events.map((e) => e.id),
    ...c.realms.flatMap((r) => [r.id, ...r.stages.map((s) => s.id)]),
  ]);

let ids = idsOf(shipped);

/** Festivals and offers can arrive from the server while the app runs. */
export function learnWords(content: GameContent): void {
  ids = idsOf(content);
}
/** Creatures are kept under made-up ids like "75-148po6s", and sooner or later chance writes "lat" or "pos". */
const isCreature = (key: string, path: string): boolean =>
  path.endsWith('.creatures') && /^[0-9a-z]+-[0-9a-z]+$/.test(key);

/** Knows plain ids and those with a group in front or a year behind: "bought:street-lamp", "city-lights:2026". */
export const isOurWord = (key: string, path = ''): boolean =>
  ids.has(key) || key.split(':').some((part) => ids.has(part)) || isCreature(key, path);
