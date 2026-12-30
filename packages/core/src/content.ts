/** Builds the indexed, immutable content that the engine works with. */

import { BALANCE } from './balance.ts';
import type { EventDef, GameContent, LiveConfig, OfferDef, RawContent, Species } from './content-types.ts';
import { DEFAULT_LIVE } from './content-types.ts';
import { isKnownGoal } from './objectives.ts';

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

/** Fills what an older or partial configuration does not know, and keeps the multipliers believable. */
function completeLive(live: Partial<LiveConfig>): LiveConfig {
  const { min, max } = BALANCE.live;
  const fit = (v: number | undefined): number =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : 1;
  const m: Partial<LiveConfig['multipliers']> = live.multipliers ?? {};
  return {
    ...DEFAULT_LIVE,
    ...live,
    multipliers: { light: fit(m.light), buttons: fit(m.buttons), xp: fit(m.xp), spawn: fit(m.spawn) },
  };
}

// The operators make festivals and offers for the newest app, and an older one hears of them as well. It leaves out what it cannot show.

/** A festival with the tasks that can be done here. Their presents may be unknown: they wait under their names, see Engine.grant(). */
const doable = (event: EventDef): EventDef => ({
  ...event,
  quests: event.quests.filter(({ objective }) => isKnownGoal(objective)),
});

/** An offer with an unknown thing would have no picture, and the rules would say no to the child who wants it. */
function knowsAllOf({ grants }: OfferDef, raw: RawContent): boolean {
  const has = (list: ReadonlyArray<{ id: string }>, id: string): boolean => list.some((one) => one.id === id);
  return grants.every((grant) => {
    switch (grant.type) {
      case 'item':
        return has(raw.items, grant.id);
      case 'cosmetic':
        return has(raw.cosmetics, grant.id);
      case 'creature':
      case 'meet':
      case 'seed':
        return has(raw.species, grant.speciesId);
      case 'buttons':
      case 'thread':
      case 'light':
      case 'xp':
      case 'pot':
      case 'pass':
        return true;
      default:
        // a kind of present that was invented later
        return false;
    }
  });
}

export function createContent(raw: RawContent, changes: Partial<LiveConfig> = DEFAULT_LIVE): GameContent {
  const live = completeLive(changes);
  const offDuty = new Set(live.disabledSpecies);
  const allOffers = override(raw.offers, live.offers);
  const offers = allOffers.filter((o) => !live.hiddenOffers.includes(o.id) && knowsAllOf(o, raw));
  const allEvents = override(raw.events, live.events.map(doable));
  const events = allEvents.filter((e) => !live.disabledEvents.includes(e.id));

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
    seedPools: raw.seedPools.map((p) => ({ ...p, species: p.species.filter((id) => !offDuty.has(id)) })),
    live,
    speciesById: index(raw.species, 'species'),
    realmById: index(raw.realms, 'realm'),
    itemById: index(raw.items, 'item'),
    cosmeticById: index(raw.cosmetics, 'cosmetic'),
    offerById: index(offers, 'offer'),
    allOffersById: index(allOffers, 'offer'),
    eventById: index(events, 'event'),
    // a festival that was switched off still owes the rewards of its finished quests
    questById: index([...raw.quests, ...allEvents.flatMap((e) => e.quests)], 'quest'),
    wildByRealm,
    lines,
  };
}
