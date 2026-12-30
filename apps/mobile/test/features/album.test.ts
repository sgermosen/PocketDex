import { content, contentWith, rawContentIn } from '@game/content';
import type { GameContent, PlayerState, SpeciesId } from '@game/core';
import { createContent, DEFAULT_LIVE, FESTIVAL_REALM, newPlayer } from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import type { Chapter, Side } from '../../src/features/album/book.ts';
import {
  bookOf,
  gridFor,
  lookOf,
  openAt,
  packsOf,
  placeIn,
  STICKER,
  sidesOf,
  wide,
} from '../../src/features/album/book.ts';
import { clueOf, homeOf, tellClue } from '../../src/features/album/clues.ts';
import type { Now } from '../../src/features/album/turning.ts';
import { fallBack, goalOf, goOver, land, lift } from '../../src/features/album/turning.ts';

const player = (): PlayerState => newPlayer(content, { id: 'p1', now: 0, guest: true });
const met = (ids: readonly SpeciesId[], firstAt = 100, purified = 1): PlayerState => ({
  ...player(),
  album: Object.fromEntries(ids.map((id) => [id, { seen: 1, purified, prismatic: 0, firstAt }])),
});
const chapterOf = (book: readonly Chapter[], id: string): Chapter => book.find((one) => one.id === id)!;
const species = (id: SpeciesId) => content.speciesById.get(id)!;
const legend = (realm: string) => content.species.find((s) => s.realm === realm && s.rarity === 'legendary')!;

describe('the book', () => {
  it('has nine chapters, and a new player can read the first globe and the festivals', () => {
    const book = bookOf(player(), content, 0);
    expect(book).toHaveLength(9);
    expect(book.map(({ all }) => all)).toEqual([40, 40, 40, 40, 40, 40, 40, 40, 48]);
    expect(book.map(({ leaves }) => leaves.length)).toEqual([5, 5, 5, 5, 5, 5, 5, 5, 6]);
    expect(book.filter(({ readable }) => readable).map(({ id }) => id)).toEqual(['cozy-hollow', FESTIVAL_REALM]);
    expect(book.every(({ have }) => have === 0)).toBe(true);
    expect(book[1]).toMatchObject({ name: 'Backyard Wilds', waitsFor: 'Cozy Hollow', awake: false });
    // five leaves, seven closed globes, six leaves of festivals
    expect(sidesOf(book)).toHaveLength(5 + 7 + 6);
  });

  it('keeps the order of the numbers, eight on every leaf', () => {
    const everybody = bookOf(
      met(
        content.species.map(({ id }) => id),
        0,
      ),
      content,
      0,
    );
    expect(everybody.every(({ have, all, readable }) => have === all && readable)).toBe(true);
    const numbers = everybody.flatMap(({ leaves }) =>
      leaves.map(({ groups }) => groups.flatMap(({ stickers }) => stickers.map((s) => s.species.no))),
    );
    expect(numbers.every((leaf) => leaf.length === 8)).toBe(true);
    expect(numbers.flat()).toEqual(content.species.map(({ no }) => no));
  });

  it('counts kinds, not how often somebody was helped', () => {
    expect(chapterOf(bookOf(met(['snoozle'], 100, 7), content, 0), 'cozy-hollow').have).toBe(1);
  });

  it('opens the page of a sleeping globe as soon as somebody from there was met', () => {
    const [friend] = content.species.filter(({ realm }) => realm === 'backyard-wilds');
    const chapter = chapterOf(bookOf(met([friend!.id]), content, 0), 'backyard-wilds');
    expect(chapter).toMatchObject({ awake: false, readable: true, have: 1 });
    const misted = { ...player(), album: { [friend!.id]: { seen: 1, purified: 0, prismatic: 0 } } };
    const page = chapterOf(bookOf(misted, content, 0), 'backyard-wilds');
    expect(page).toMatchObject({ readable: true, have: 0 });
    expect(page.leaves[0]!.groups[0]!.stickers[0]).toMatchObject({ look: 'misted', fresh: false });
  });

  it('keeps the friends of a festival that is switched off, without its name and its dates', () => {
    const without = contentWith({ ...DEFAULT_LIVE, disabledEvents: ['home-lights'] });
    const chapter = chapterOf(bookOf(met(['knotlight']), without, 0), FESTIVAL_REALM);
    const [first, second] = chapter.leaves[0]!.groups;
    expect(first!.festival).toEqual({ id: 'home-lights', def: undefined });
    expect(first!.stickers[0]).toMatchObject({ species: { id: 'knotlight' }, look: 'friend' });
    expect(second!.festival!.def!.name).toBe('Lantern Friends');
  });

  it('knows who is fresh, and that very old friends without a date are not', () => {
    const state = met(['snoozle'], 500);
    const fresh = (since: number): boolean =>
      chapterOf(bookOf(state, content, since), 'cozy-hollow').leaves.some(({ groups }) =>
        groups[0]!.stickers.some((sticker) => sticker.fresh),
      );
    expect([fresh(0), fresh(499), fresh(500)]).toEqual([true, true, false]);
    delete state.album.snoozle!.firstAt;
    expect(fresh(0)).toBe(false);
  });

  it('is not confused by names that every object has', () => {
    expect(lookOf({ album: {} }, 'constructor')).toBe('shape');
  });
});

describe('where the book opens', () => {
  const at = (state: PlayerState, realm: string, since = 0, wished = false): Pick<Side, 'number'> & { id: string } => {
    const sides = sidesOf(bookOf(state, content, since));
    const { chapter, number } = sides[openAt(sides, realm, wished)]!;
    return { id: chapter.id, number };
  };
  it('is the first new friend of this globe', () => {
    const [last] = content.species.filter(({ no }) => no === 38);
    expect(at(met([last!.id]), 'cozy-hollow')).toEqual({ id: 'cozy-hollow', number: 4 });
    expect(at(met([last!.id]), 'cozy-hollow', 100)).toEqual({ id: 'cozy-hollow', number: 0 });
  });
  it('is a new friend from somewhere else when nothing is new here, unless a globe was asked for', () => {
    const state = met([legend(FESTIVAL_REALM).id]);
    expect(at(state, 'cozy-hollow')).toEqual({ id: FESTIVAL_REALM, number: 0 });
    expect(at(state, 'cozy-hollow', 0, true)).toEqual({ id: 'cozy-hollow', number: 0 });
  });
  it('is the closed page of a globe that sleeps, and the first page for a globe that nobody knows', () => {
    expect(at(player(), 'puddle-harbor', 0, true)).toEqual({ id: 'puddle-harbor', number: 0 });
    expect(at(player(), 'no-such-globe', 0, true)).toEqual({ id: 'cozy-hollow', number: 0 });
  });
});

it('finds the same page again when a globe wakes up while the book is open', () => {
  const asleep = sidesOf(bookOf(player(), content, 0));
  const last = asleep.length - 1;
  const place = { id: asleep[last]!.chapter.id, number: asleep[last]!.number };
  const [friend] = content.species.filter(({ realm }) => realm === 'backyard-wilds');
  const awake = sidesOf(bookOf(met([friend!.id]), content, 0));
  expect(awake).toHaveLength(asleep.length + 4);
  expect(placeIn(awake, place)).toBe(last + 4);
  expect(placeIn(awake, null)).toBeNull();
  expect(placeIn(asleep, { id: 'backyard-wilds', number: 3 })).toBeNull();
});

it('loads a globe that can be read, and of the festivals only those that were met or are on', () => {
  const book = bookOf(met(['knotlight']), content, 0);
  expect(packsOf(chapterOf(book, 'cozy-hollow'), [])).toEqual(['cozy-hollow']);
  expect(packsOf(chapterOf(book, 'backyard-wilds'), [])).toEqual([]);
  expect(packsOf(chapterOf(book, FESTIVAL_REALM), ['long-light'])).toEqual(['home-lights', 'long-light']);
});

describe('the pattern of a leaf', () => {
  /** Points inside of a leaf on the four phones of e2e/support/game.ts. */
  const rooms = {
    small: { width: 292, height: 212 },
    phone: { width: 320, height: 424 },
    wide: { width: 360, height: 512 },
    tablet: { width: 490, height: 760 },
  };
  it.each(Object.entries(rooms))('never scrolls and never gets smaller than a thumb: %s', (_, { width, height }) => {
    for (const [count, tall] of [
      [8, height],
      [4, height / 2 - 56],
    ] as const) {
      const { rows, sticker } = gridFor(width, tall, 22, count);
      expect(rows.reduce((a, b) => a + b, 0)).toBe(count);
      expect(sticker).toBeGreaterThanOrEqual(STICKER.least);
      expect(sticker).toBeLessThanOrEqual(STICKER.most);
      expect(sticker * Math.max(...rows)).toBeLessThanOrEqual(width);
      if (sticker > STICKER.least) expect((sticker + 22) * rows.length).toBeLessThanOrEqual(tall);
    }
  });
  it('takes the pattern with the biggest stickers', () => {
    expect(gridFor(292, 212, 22).rows).toEqual([4, 4]);
    expect(gridFor(320, 424, 22).rows).toEqual([3, 2, 3]);
    expect(gridFor(230, 600, 22).rows).toEqual([2, 2, 2, 2]);
    // a globe with another number of Brumigos, one day
    expect(gridFor(320, 424, 22, 6).rows).toEqual([4, 2]);
  });
});

describe('a clue', () => {
  const nobody = player();
  it('says for everybody where they belong', () => {
    const key = (id: SpeciesId, state = nobody, of: GameContent = content) => clueOf(species(id), state, of);
    const globe = content.realms[0]!;
    expect(key(globe.guardian)).toEqual({ key: 'guardian', globe: 'Cozy Hollow' });
    expect(key(legend(globe.id).id)).toEqual({ key: 'legend', globe: 'Cozy Hollow', awake: false });
    const free = {
      ...nobody,
      realms: { ...nobody.realms, [globe.id]: { ...nobody.realms[globe.id]!, cleared: true } },
    };
    expect(key(legend(globe.id).id, free)).toMatchObject({ awake: true });
    expect(key('hearthold')).toEqual({ key: 'festivalLegend', festival: 'Festival of Home Lights' });
    expect(key('knotlight')).toMatchObject({ key: 'festival', window: { start: '12-15', end: '01-07' } });
    expect(key('knotlight', nobody, contentWith({ ...DEFAULT_LIVE, disabledEvents: ['home-lights'] }))).toEqual({
      key: 'someFestival',
    });
    expect(key('snoozle')).toEqual({ key: 'place', ring: 0, daypart: 'dawn' });
    expect(key('duvetta')).toMatchObject({ key: 'place' });
    expect(key('duvetta', met(['snoozle']))).toEqual({ key: 'grows', name: 'Dozibel' });
    expect(homeOf(species('duvetta'), nobody, content)).toMatchObject({ key: 'place' });
    expect(clueOf({ ...species('snoozle'), role: 'gift' }, nobody, content)).toEqual({ key: 'present' });
  });

  it('says both sentences of a place and a time, and the dates of a festival', () => {
    const t = createTranslator('en');
    const words = (id: SpeciesId) => tellClue(clueOf(species(id), nobody, content), t);
    expect(words('snoozle')).toBe('It likes to be close to the porch. Early morning is its favourite time.');
    expect(words('knotlight')).toMatch(/^Festival of Home Lights, from .*15.* to .*7.*\. It comes back every year\.$/);
    const { window: _, ...once } = content.eventById.get('home-lights')!;
    const events = [{ ...once, window: { from: '2027-12-01', to: '2027-12-03' } }];
    expect(tellClue(clueOf(species('knotlight'), nobody, contentWith({ ...DEFAULT_LIVE, events })), t)).not.toMatch(
      /every year/,
    );
  });

  it.each(['en', 'es'])(
    'is there for all 368, whoever is a friend already, and never sends anybody out: %s',
    (language) => {
      const t = createTranslator(language);
      const own = createContent(rawContentIn(language));
      const everybody = met(own.species.map(({ id }) => id));
      for (const state of [player(), everybody])
        for (const one of own.species)
          for (const clue of [clueOf(one, state, own), homeOf(one, state, own)]) {
            const words = tellClue(clue, t);
            expect(words, one.id).toMatch(/^[\p{Lu}¡¿].{8,}\.$/u);
            expect(words, one.id).not.toMatch(/[{}]|undefined|album\.|\b(only|hurry|until|solo|apúrate|hasta que)\b/i);
          }
    },
  );
});

it.each(['en', 'es'])('every page has all of its texts: %s', (language) => {
  const own = createContent(rawContentIn(language));
  for (const one of own.species) {
    for (const text of [one.name, one.moment, one.mischief, one.gift, one.askTogether])
      expect(text.trim(), one.id).not.toBe('');
    expect(own.itemById.get(one.treat)?.name, one.id).toBeTruthy();
    expect(
      own.lines.get(one.line)?.map(({ id }) => id),
      one.id,
    ).toContain(one.id);
  }
});

describe('the names below the stickers', () => {
  it('knows that an M needs more room than an i, as the font has it', () => {
    // measured in the file of the font
    for (const [name, real] of Object.entries({
      Muchocolate: 5.81,
      Mallowink: 4.62,
      Castillojín: 4.5,
      Gorretera: 4.46,
      Cocoamoo: 4.75,
      Espaguediente: 6.71,
    })) {
      const share = wide(name) / real;
      expect(share, name).toBeGreaterThan(0.93);
      expect(share, name).toBeLessThan(1.15);
    }
  });
});

describe('turning the pages', () => {
  const first: Now = { at: 0, next: null, by: 'arrow' };
  const tell = (now: Now, ...news: Array<(now: Now) => Now>): Now => news.reduce((old, one) => one(old), now);
  const on = (now: Now): Now => lift(now, 1, 5);
  const back = (now: Now): Now => lift(now, -1, 5);
  const arrow = (to: number): Now => ({ at: to - 1, next: to, by: 'arrow' });

  it('counts every quick finger, although no page has arrived yet', () => {
    const now = tell(first, on, goOver, on, goOver, on, goOver);
    expect(goalOf(now)).toBe(3);
    // at most one page lies below the one on top
    expect(now).toEqual({ at: 2, next: 3, by: 'over' });
    expect(land(now)).toEqual({ at: 3, next: null, by: 'arrow' });
  });

  it('takes a finger that comes while an arrow turns a page', () => {
    expect(goalOf(tell(arrow(2), on, goOver, land))).toBe(3);
    expect(goalOf(tell(arrow(2), back, goOver, land))).toBe(1);
  });

  it('takes the next finger while the page of the last one falls back', () => {
    expect(tell(first, on, fallBack)).toEqual(first);
    expect(goalOf(tell(first, on, on, goOver, land))).toBe(1);
  });

  it('stays in the book, and a page on its way arrives when a finger stops it', () => {
    expect(back(first)).toBe(first);
    expect(on(arrow(4))).toEqual({ at: 4, next: null, by: 'arrow' });
    expect(tell(arrow(4), on, goOver, land)).toEqual({ at: 4, next: null, by: 'arrow' });
  });

  it('does not let old news of a page undo what a finger holds now', () => {
    const held = tell(first, on, goOver, on);
    expect(land(held)).toBe(held);
    expect(fallBack(arrow(1))).toEqual(arrow(1));
  });
});
