/** Reading and changing a LiveConfig. Every function returns a new object; the original is never touched. */
import type { EventDef, LiveConfig, OfferDef, RawContent } from '@game/core';

type ById = { id: string };

export const byId = <T extends ById>(list: readonly T[], id: string): T | undefined => list.find((x) => x.id === id);

export const putById = <T extends ById>(list: readonly T[], entry: T): T[] =>
  byId(list, entry.id) ? list.map((x) => (x.id === entry.id ? entry : x)) : [...list, entry];

export const dropById = <T extends ById>(list: readonly T[], id: string): T[] => list.filter((x) => x.id !== id);

/** Adds an id to a list of ids or removes it. */
export const setMember = (list: readonly string[], id: string, member: boolean): string[] =>
  member ? (list.includes(id) ? [...list] : [...list, id]) : list.filter((x) => x !== id);

/** Same data, whatever the order of the keys. */
export function sameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
  return [...keys].every((k) => sameData(x[k], y[k]));
}

const merged = <T extends ById>(shipped: readonly T[], changed: readonly T[]): T[] =>
  changed.reduce<T[]>((list, entry) => putById(list, entry), [...shipped]);

/** All festivals with the live changes, also the ones that are switched off. */
export const festivalsOf = (raw: RawContent, live: LiveConfig): EventDef[] => merged(raw.events, live.events);
/** All offers with the live changes, also the hidden ones. */
export const offersOf = (raw: RawContent, live: LiveConfig): OfferDef[] => merged(raw.offers, live.offers);

/** What the content check looks at: everything, nothing switched off. */
export const contentWithDraft = (raw: RawContent, live: LiveConfig): RawContent => ({
  ...raw,
  events: festivalsOf(raw, live),
  offers: offersOf(raw, live),
});

/** Saves a festival. A copy that equals the shipped one is not kept, so that later app versions can improve it. */
export function putFestival(live: LiveConfig, festival: EventDef, raw: RawContent): LiveConfig {
  const shipped = byId(raw.events, festival.id);
  const events =
    shipped && sameData(shipped, festival) ? dropById(live.events, festival.id) : putById(live.events, festival);
  return { ...live, events };
}

/** Deletes a live festival or goes back to the shipped version. */
export const dropFestival = (live: LiveConfig, id: string, raw: RawContent): LiveConfig => ({
  ...live,
  events: dropById(live.events, id),
  disabledEvents: byId(raw.events, id) ? live.disabledEvents : live.disabledEvents.filter((x) => x !== id),
});

// ---------------------------------------------------------------- somebody else has published

const mergeRecord = <T>(
  old: Record<string, T>,
  mine: Record<string, T>,
  theirs: Record<string, T>,
): Record<string, T> => {
  const out: Record<string, T> = {};
  for (const key of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const value = sameData(old[key], mine[key]) ? theirs[key] : mine[key];
    if (value !== undefined) out[key] = value;
  }
  return out;
};

const mergeEntries = <T extends ById>(old: readonly T[], mine: readonly T[], theirs: readonly T[]): T[] => {
  const record = (list: readonly T[]): Record<string, T> => Object.fromEntries(list.map((x) => [x.id, x]));
  return Object.values(mergeRecord(record(old), record(mine), record(theirs)));
};

const mergeIds = (old: readonly string[], mine: readonly string[], theirs: readonly string[]): string[] => {
  const all = new Set([...theirs, ...mine]);
  return [...all].filter((id) => (old.includes(id) === mine.includes(id) ? theirs.includes(id) : mine.includes(id)));
};

/** Puts my changes (old -> mine) on top of what was published meanwhile. Nobody's work gets lost silently. */
export function rebase(old: LiveConfig, mine: LiveConfig, theirs: LiveConfig): LiveConfig {
  return {
    version: theirs.version,
    multipliers: mergeRecord(old.multipliers, mine.multipliers, theirs.multipliers) as LiveConfig['multipliers'],
    events: mergeEntries(old.events, mine.events, theirs.events),
    disabledEvents: mergeIds(old.disabledEvents, mine.disabledEvents, theirs.disabledEvents),
    disabledSpecies: mergeIds(old.disabledSpecies, mine.disabledSpecies, theirs.disabledSpecies),
    offers: mergeEntries(old.offers, mine.offers, theirs.offers),
    hiddenOffers: mergeIds(old.hiddenOffers, mine.hiddenOffers, theirs.hiddenOffers),
    announcements: mergeEntries(old.announcements, mine.announcements, theirs.announcements),
    flags: mergeRecord(old.flags, mine.flags, theirs.flags),
  };
}
