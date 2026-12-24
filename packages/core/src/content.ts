/** Builds the indexed, immutable content that the engine works with. */
import type { GameContent, LiveConfig, RawContent, Species } from './content-types.ts';
import { DEFAULT_LIVE } from './content-types.ts';

const index = <T extends { id: string }>(list: readonly T[], what: string): Map<string, T> => {
  const map = new Map<string, T>();
  for (const entry of list) {
    if (map.has(entry.id)) throw new Error(`Duplicate ${what} id: ${entry.id}`);
    map.set(entry.id, entry);
  }
  return map;
};

const override = <T extends { id: string }>(base: readonly T[], extra: readonly T[]): T[] => {
  const byId = new Map(base.map((x) => [x.id, x]));
  for (const x of extra) byId.set(x.id, x);
  return [...byId.values()];
};

export function createContent(raw: RawContent, live: LiveConfig = DEFAULT_LIVE): GameContent {
  const offDuty = new Set(live.disabledSpecies);
  const offers = override(raw.offers, live.offers).filter((o) => !live.hiddenOffers.includes(o.id));
  const events = override(raw.events, live.events).filter((e) => !live.disabledEvents.includes(e.id));

  const wildByRealm = new Map<string, Species[]>();
  const lines = new Map<string, Species[]>();
  for (const s of raw.species) {
    if ((s.role ?? 'wild') === 'wild' && !offDuty.has(s.id)) {
      const list = wildByRealm.get(s.realm) ?? [];
      list.push(s);
      wildByRealm.set(s.realm, list);
    }
    const line = lines.get(s.line) ?? [];
    line.push(s);
    line.sort((a, b) => a.stage - b.stage);
    lines.set(s.line, line);
  }

  return {
    ...raw,
    offers,
    events,
    live,
    speciesById: index(raw.species, 'species'),
    realmById: index(raw.realms, 'realm'),
    itemById: index(raw.items, 'item'),
    cosmeticById: index(raw.cosmetics, 'cosmetic'),
    offerById: index(offers, 'offer'),
    eventById: index(events, 'event'),
    questById: index([...raw.quests, ...events.flatMap((e) => e.quests)], 'quest'),
    wildByRealm,
    lines,
  };
}
