/** The album as chapters, leaves and stickers. Pure: what was met, what wakes up later, and how big a sticker may be. */
import type { EventDef, EventId, GameContent, PlayerState, RealmId, Species } from '@game/core';
import { FESTIVAL_REALM } from '@game/core';

/** friend = lives in the album; misted = was met, but not helped yet; shape = nobody has met it. */
export type Look = 'friend' | 'misted' | 'shape';

export interface Sticker {
  species: Species;
  look: Look;
  /** Moved in since the album was looked at the last time. */
  fresh: boolean;
}
/** Stickers that belong together: half a leaf for a festival, a whole leaf of a globe. */
export interface Group {
  festival: { id: EventId; def: EventDef | undefined } | null;
  stickers: Sticker[];
}
export interface Leaf {
  groups: Group[];
}
export interface Chapter {
  id: RealmId;
  /** null = the festivals, whose name is a text of the app. */
  name: string | null;
  awake: boolean;
  /** Awake, or somebody from there was met already: dream seeds and trades bring friends from any globe. */
  readable: boolean;
  /** Name of the globe that shines before this one wakes up. */
  waitsFor?: string;
  have: number;
  all: number;
  leaves: Leaf[];
}
/** One side of the book. A chapter that cannot be read yet is a single closed one. */
export interface Side {
  chapter: Chapter;
  /** Counted from 0 inside of its chapter. */
  number: number;
  leaf: Leaf | null;
}

export const ON_A_LEAF = 8;
const FOR_A_FESTIVAL = 4;

type Known = Pick<PlayerState, 'album' | 'realms'>;
type Pages = Pick<GameContent, 'species' | 'realms' | 'realmById' | 'eventById'>;

export function lookOf({ album }: Pick<PlayerState, 'album'>, id: string): Look {
  const entry = Object.hasOwn(album, id) ? album[id] : undefined;
  return entry?.purified ? 'friend' : entry?.seen ? 'misted' : 'shape';
}

const inParts = <T>(list: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

export function bookOf(player: Known, content: Pages, since: number): Chapter[] {
  const byRealm = new Map<RealmId, Sticker[]>();
  for (const species of [...content.species].sort((a, b) => a.no - b.no)) {
    const look = lookOf(player, species.id);
    const firstAt = player.album[species.id]?.firstAt;
    const sticker = { species, look, fresh: look === 'friend' && firstAt !== undefined && firstAt > since };
    byRealm.set(species.realm, [...(byRealm.get(species.realm) ?? []), sticker]);
  }

  const chapter = (id: RealmId, name: string | null, awake: boolean, leavesOf: (all: Sticker[]) => Leaf[]): Chapter => {
    const all = byRealm.get(id) ?? [];
    return {
      id,
      name,
      awake,
      readable: awake || all.some(({ look }) => look !== 'shape'),
      have: all.filter(({ look }) => look === 'friend').length,
      all: all.length,
      leaves: leavesOf(all),
    };
  };
  const globes = content.realms.map((realm): Chapter => {
    const before = realm.unlockAfter ? content.realmById.get(realm.unlockAfter) : undefined;
    return {
      ...chapter(realm.id, realm.name, player.realms[realm.id]?.unlocked ?? false, (all) =>
        inParts(all, ON_A_LEAF).map((stickers) => ({ groups: [{ festival: null, stickers }] })),
      ),
      ...(before ? { waitsFor: before.name } : {}),
    };
  });
  return [...globes, chapter(FESTIVAL_REALM, null, true, (all) => festivalLeaves(all, content))];
}

/** Two festivals on a leaf. One that is switched off keeps its place and its friends, only its name and its dates are gone. */
function festivalLeaves(all: readonly Sticker[], { eventById }: Pick<GameContent, 'eventById'>): Leaf[] {
  const festivals = new Map<EventId, Sticker[]>();
  for (const sticker of all) {
    const id = sticker.species.eventId ?? '';
    festivals.set(id, [...(festivals.get(id) ?? []), sticker]);
  }
  const groups = [...festivals].map(
    ([id, stickers]): Group => ({ festival: { id, def: eventById.get(id) }, stickers }),
  );
  return inParts(groups, ON_A_LEAF / FOR_A_FESTIVAL).map((two) => ({ groups: two }));
}

/** The whole book from the first page to the last, as somebody turns it. */
export const sidesOf = (book: readonly Chapter[]): Side[] =>
  book.flatMap((chapter): Side[] =>
    chapter.readable
      ? chapter.leaves.map((leaf, number) => ({ chapter, number, leaf }))
      : [{ chapter, number: 0, leaf: null }],
  );

const isFresh = ({ leaf }: Side): boolean =>
  leaf?.groups.some(({ stickers }) => stickers.some(({ fresh }) => fresh)) ?? false;

/**
 * Where the book opens: in the wanted globe at its first new friend, else at its beginning. Somebody new from anywhere else, from a
 * festival or out of a dream seed, comes before a page on which nothing has happened.
 */
export function openAt(sides: readonly Side[], realm: RealmId, wished = false): number {
  const here = (side: Side): boolean => side.chapter.id === realm;
  const places = [
    sides.findIndex((side) => here(side) && isFresh(side)),
    ...(wished ? [] : [sides.findIndex(isFresh)]),
    sides.findIndex(here),
  ];
  return places.find((at) => at >= 0) ?? 0;
}

/** A page by its name: page numbers of the whole book change when a globe wakes up. */
export interface Place {
  id: RealmId;
  number: number;
}
/** The same page in a book that was bound again. null = there is none. */
export function placeIn(sides: readonly Side[], place: Place | null): number | null {
  if (!place) return null;
  const at = sides.findIndex(({ chapter, number }) => chapter.id === place.id && number === place.number);
  return at >= 0 ? at : null;
}

/** The models that this chapter needs. Of the festivals only those that were met or are on: the others would fill the phone for nothing. */
export function packsOf({ id, readable, leaves }: Chapter, running: readonly EventId[]): string[] {
  if (!readable) return [];
  if (id !== FESTIVAL_REALM) return [id];
  return leaves
    .flatMap(({ groups }) => groups)
    .filter(({ festival, stickers }) => running.includes(festival!.id) || stickers.some(({ look }) => look !== 'shape'))
    .map(({ festival }) => festival!.id);
}

export interface Grid {
  /** Stickers in each row. */
  rows: readonly number[];
  sticker: number;
}
/** A sticker is never smaller than a thumb and never bigger than its picture is sharp. */
export const STICKER = { least: 56, most: 164 } as const;
/** Between two stickers, and between a name and the next sticker. */
const AIR = 8;
/** Every row has the middle of the leaf as its middle, so three, two and three lie there like stickers and not like a table. */
const PATTERNS: Record<number, readonly (readonly number[])[]> = {
  [ON_A_LEAF]: [
    [3, 2, 3],
    [2, 2, 2, 2],
    [4, 4],
  ],
  [FOR_A_FESTIVAL]: [[4], [2, 2]],
};

/** The pattern with the biggest stickers for this much room, with one line of `name` points below each of them. A leaf never scrolls. */
export function gridFor(width: number, height: number, name: number, count: number = ON_A_LEAF): Grid {
  const sizeIn = (rows: readonly number[]): number =>
    Math.min(width / Math.max(...rows) - AIR, height / rows.length - name - AIR);
  const patterns = PATTERNS[count] ?? [inParts(Array.from({ length: count }), 4).map((row) => row.length)];
  const best = patterns.reduce((a, b) =>
    Math.min(sizeIn(b), STICKER.most) > Math.min(sizeIn(a), STICKER.most) ? b : a,
  );
  return { rows: best, sticker: Math.floor(Math.min(STICKER.most, Math.max(STICKER.least, sizeIn(best)))) };
}

/** How wide a name is, as a share of the size of its letters: an M needs three times the room of an i. Measured in Baloo 2 Bold, at most 7 % too little. */
export const wide = (name: string): number =>
  [...name].reduce((sum, one) => sum + (/[mw]/i.test(one) ? 0.82 : /[fijlrtIí' ]/.test(one) ? 0.35 : 0.56), 0);
