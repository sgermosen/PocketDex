/**
 * What the stores, a lawyer and the families read about money, friends and festivals, compared with the game itself. Whoever changes
 * an offer or a rule sees only the code: this test names the sentence that is no longer true.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rawContent, rawContentIn } from '@game/content';
import type { Grant, OfferDef } from '@game/core';
import { daysBetween, storeProductId } from '@game/core';
import { createTranslator, LANGUAGES } from '@game/i18n';
import { describe, expect, it } from 'vitest';

const read = (file: string): string =>
  readFileSync(fileURLToPath(new URL(`../../docs/${file}`, import.meta.url)), 'utf8');
/** The part of a document that says something. It has to be there, and only once. */
function part(file: string, pattern: RegExp): string {
  const found = [...read(file).matchAll(new RegExp(pattern, 'gmu'))];
  expect(found, `${file} has no single part like ${pattern}`).toHaveLength(1);
  return found[0]![0].toLowerCase();
}

/** The row of a table that begins with this name. */
const row = (file: string, name: string): string => part(file, new RegExp(`^\\| \\*\\*${name}\\*\\*.*$`));

/** "1.99", as our documents write it. */
const dollars = ({ price }: OfferDef): string => (price.currency === 'real' ? (price.cents / 100).toFixed(2) : '');

/** The words that a text needs for each language. A new language brings its own. */
const WORDS: Record<string, { friends: RegExp[]; together: RegExp; room: RegExp; street: RegExp; numbers: string }> = {
  en: {
    friends: [/picture/, /treat/, /trade/],
    together: /cheer.*together/,
    room: /room for/,
    street: /a run across the street/,
    numbers: 'no one two three four five six seven eight nine ten',
  },
  es: {
    friends: [/dibujo/, /golosina/, /intercambi/],
    together: /animar junt/,
    room: /caben/,
    street: /se cruza corriendo/,
    numbers: 'ningún un dos tres cuatro cinco seis siete ocho nueve diez',
  },
};

const languages = LANGUAGES.map(({ id }) => id);

describe.each(languages)('what costs money, in %s', (language) => {
  const { items, cosmetics, offers } = rawContentIn(language);
  const forSale = offers.filter((offer) => offer.section === 'family');
  const listing = (id: string) => part(`store/LISTING_${language.toUpperCase()}.md`, new RegExp(`^${id} \\|.*$`));
  const isThing = (grant: Grant) => (grant.type === 'item' ? [grant] : []);

  it('comes back when the game ends', () => {
    const terms = part(`legal/${language}/terms-of-use.md`, /^## 9\.[^#]*/).replace(/\s+/g, ' ');
    const sold = new Set(forSale.flatMap((offer) => offer.grants.flatMap(isThing).map((grant) => grant.id)));
    expect(sold.size).toBeGreaterThan(0);
    const promised = items.filter((item) => terms.includes(item.plural.toLowerCase())).map((item) => item.id);
    expect(promised.sort()).toEqual([...sold].sort());
  });

  it('is as much as the shop, the stores and the rules for refunds say, and nothing else', () => {
    const numbers = WORDS[language]!.numbers.split(' ');
    /** What a text says is in the pack: { 'cloud-ride': 5 }. */
    const said = (text: string): Record<string, number> =>
      Object.fromEntries(
        items.flatMap(({ id, name, plural }) => {
          const found = new RegExp(`(\\S+) (?:${plural}|${name})\\b`, 'i').exec(text.replaceAll('*', ''));
          return found ? [[id, Number(found[1]) || numbers.indexOf(found[1]!.toLowerCase())]] : [];
        }),
      );
    const packs = forSale.filter((offer) => offer.grants.some((grant) => grant.type === 'item'));
    expect(packs.length).toBeGreaterThan(0);
    for (const pack of packs) {
      const { id, name, description, grants } = pack;
      const inside = Object.fromEntries(grants.flatMap(isThing).map((grant) => [grant.id, grant.qty]));
      // soft: whoever changes the pack hears of every text at once
      expect.soft(said(description), 'the shop').toEqual(inside);
      expect.soft(said(listing(storeProductId(id))), 'the stores').toEqual(inside);
      expect.soft(said(row(`legal/${language}/refunds.md`, name)), 'the rules for refunds').toEqual(inside);
      if (language !== 'en') continue;
      const design = row('GAME_DESIGN.md', name);
      expect.soft(said(design), 'the game design').toEqual(inside);
      expect.soft(design, 'the game design').toContain(`| ${dollars(pack)} |`);
    }
  });

  it('has the name that the wardrobe gives it: nobody buys "a globe"', () => {
    const [glass] = cosmetics.filter((look) => look.id === 'globe-starry').map((look) => look.name.toLowerCase());
    const [pack] = forSale.filter((offer) => offer.id === 'supporter-pack');
    const refunds = row(`legal/${language}/refunds.md`, pack!.name);
    for (const text of [pack!.description.toLowerCase(), listing('supporter_pack'), refunds])
      expect(text).toContain(glass);
  });

  it('gives room for Light, never Light itself', () => {
    expect(listing('keeper_pass_30')).toMatch(WORDS[language]!.room);
  });
});

it.each([
  ['en', 'store/REVIEW_NOTES.md', /\bFriends can [^.]*\./],
  ['en', 'store/AGE_RATING.md', /^\| Can players interact .*$/],
  ['en', 'legal/en/community-rules.md', /^There is no chat [^#]*/],
  ['es', 'legal/es/community-rules.md', /^En el juego no hay chat[^#]*/],
  ['en', 'legal/en/privacy-for-children.md', /"Friends can [^"]*"/],
  ['es', 'legal/es/privacy-for-children.md', /«Tus amistades [^»]*»/],
  ['en', 'legal/en/privacy-notice.md', /A friend sees[^#]*?Nothing more\./],
  ['es', 'legal/es/privacy-notice.md', /Una amistad ve[^#]*?Nada más\./],
])('friends exchange pictures, treats and creatures: %s, %s', (language, file, pattern) => {
  const text = part(file, pattern);
  for (const word of WORDS[language]!.friends) expect(text).toMatch(word);
});

it.each([
  ['en', 'store/REVIEW_NOTES.md', /\bFriends can [^.]*\./],
  ['en', 'store/AGE_RATING.md', /^\| Can players interact .*$/],
  ['en', 'legal/en/community-rules.md', /^There is no chat [^#]*/],
  ['es', 'legal/es/community-rules.md', /^En el juego no hay chat[^#]*/],
  ['en', 'legal/en/privacy-for-children.md', /"Friends can [^"]*"/],
  ['es', 'legal/es/privacy-for-children.md', /«Tus amistades [^»]*»/],
  ['en', 'legal/en/privacy-notice.md', /Nothing more\. Families[^#]*?live[^.]*\./],
  ['es', 'legal/es/privacy-notice.md', /Nada más\. Las familias[^#]*?en vivo[^.]*\./],
  ['en', 'legal/en/parental-consent.md', /^\*\*Friends from other families[^#]*?live\./],
  ['es', 'legal/es/parental-consent.md', /^\*\*Las amistades de otras familias[^#]*?en\s+vivo\./],
])('friends also play a Cheer-Off together, live: %s, %s', (language, file, pattern) => {
  expect(part(file, pattern)).toMatch(WORDS[language]!.together);
});

it.each(languages)('the rule at the street says what nobody does, not only a proverb: %s', (language) => {
  expect(part(`legal/${language}/before-the-first-walk.md`, /^\| \*\*2\..*$/)).toMatch(WORDS[language]!.street);
});

it('the map is repaired as often as whoever makes it says, and a dangerous place leaves the game within a day', () => {
  const said = part('legal/SAFETY_CONCEPT.md', /^7\. \*\*When the map is wrong(?:.*\n)+?(?=\n)/);
  const done = part('../infra/README.md', /^## A wrong or dangerous place on the map\n(?:.*\n)+?(?=## )/);
  for (const text of [said, done]) {
    expect(text).toMatch(/within a day/);
    expect(text).toMatch(/half (?:a )?year/);
  }
  // the page behind the link knows the way by hand as well
  expect(said).toMatch(/by hand within days/);
  expect(done).toMatch(/does it have to be sooner\?/);
  // the clock of the people who read the letters is the same
  expect(part('legal/SAFETY_CONCEPT.md', /^\| \*\*S3 .*$/)).toMatch(/within a day/);
});

it('a child has the same play name on the first picture in every language', () => {
  const badge = /badge that says "([^"]+)"/.exec(read('legal/en/privacy-for-children.md'))![1]!;
  for (const language of languages)
    expect(read(`legal/${language}/privacy-for-children.md`)).toContain(createTranslator(language).nickname(badge));
});

it('whoever creates the products in the stores reads the prices of the shop', () => {
  for (const offer of rawContent.offers.filter(({ price }) => price.currency === 'real')) {
    const product = part('store/README.md', new RegExp(`^\\|.*\`${storeProductId(offer.id)}\`.*$`));
    expect.soft(product, offer.id).toContain(`| ${dollars(offer)} `);
  }
});

it('the testers of the stores look for as many products as they find: a shortcut is not for sale at first', () => {
  const cents = rawContent.offers.flatMap(({ price, shortcut }) =>
    price.currency === 'real' && !shortcut ? [price.cents] : [],
  );
  const cost = (cents.reduce((sum, one) => sum + one, 0) / 100).toFixed(2);
  const word = ['four', 'five', 'six', 'seven', 'eight'][cents.length - 4]!;
  expect(part('store/REVIEW_NOTES.md', /^4\. \[ \] Purchases on.*$/)).toContain(
    `all ${word} products together cost ${cost} `,
  );
  expect(part('store/REVIEW_NOTES.md', /^Family tab > teacup > Family store\..*$/)).toContain(` ${word} products,`);
});

describe('the answers for the age rating', () => {
  it('know how long a festival is', () => {
    const days = rawContent.events.map(({ window }) => {
      if (!('start' in window)) throw new Error('A festival of the game comes back every year');
      const { start, end } = window;
      return 1 + daysBetween(`2026-${start}`, `${end < start ? 2027 : 2026}-${end}`);
    });
    expect(read('store/AGE_RATING.md')).toContain(`${Math.min(...days)} to ${Math.max(...days)} days of a festival`);
  });

  it('are right that no dream seed is sold', () => {
    const seeds = new Set(rawContent.items.filter((item) => item.kind === 'seed').map((item) => item.id));
    const sold = rawContent.offers.filter((offer) =>
      offer.grants.some((grant) => grant.type === 'seed' || (grant.type === 'item' && seeds.has(grant.id))),
    );
    expect(sold.map((offer) => offer.id)).toEqual([]);
    expect(part('store/AGE_RATING.md', /^\| Loot boxes .*$/)).toContain('dream seeds are never sold');
  });
});
