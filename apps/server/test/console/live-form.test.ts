/** The form of the live settings by itself: every field with rubbish in it, and nothing of what is shipped gets lost. */
import { rawContent } from '@game/content';
import type { EventDef, LiveConfig, Objective, OfferDef } from '@game/core';
import { DEFAULT_LIVE, GROUND_PATTERNS } from '@game/core';
import { describe, expect, it } from 'vitest';
import { liveSchema } from '../../src/services/live-schema.ts';

const accepts = (live: unknown): boolean => liveSchema.safeParse(live).success;
const live = (patch: Partial<Record<keyof LiveConfig, unknown>>): unknown => ({ ...DEFAULT_LIVE, ...patch });

const objectives: Objective[] = [
  { kind: 'walk', meters: 500 },
  {
    kind: 'purify',
    count: 3,
    element: 'splash',
    mood: 'shy',
    rarity: 'rare',
    ring: 2,
    realm: 'pepperoni-meadow',
    speciesId: 'snoozle',
    eventId: 'home-lights',
  },
  { kind: 'discover', count: 1, realm: 'pepperoni-meadow' },
  { kind: 'ribbon', count: 1, seal: 'star' },
  { kind: 'feeling', count: 1, mood: 'shy' },
  ...(['softspot', 'well', 'feed', 'hearts', 'levelup', 'glowup', 'hatch', 'match', 'together'] as const).map(
    (kind) => ({ kind, count: 1 }),
  ),
];
const colours = ['#ffb648', '#FFE9C9', '#7ccf6b', '#6fd0ff'];
/** Every field that there is, once. */
const festival: EventDef = {
  id: 'little-feast',
  name: 'Little Feast',
  tagline: 'Everybody brings a spoon',
  description: 'The longest table of the year.',
  window: { from: '2027-03-10', to: '2027-03-14' },
  theme: {
    icon: 'ice-pop',
    sky: ['#aee3ff', '#fff4d9'],
    ground: '#7ccf6b',
    groundAlt: '#68b85a',
    floor: { pattern: 'check', colours: colours.slice(0, GROUND_PATTERNS.check) },
    path: '#e8d3a2',
    water: '#6fd0ff',
    accent: '#ff8a5c',
    fog: '#dff4ff',
    particles: 'petals',
    music: 'festDay',
  },
  species: ['knotlight'],
  spawnShare: 0.2,
  quests: objectives.map((objective, i) => ({
    id: `feast-${i}`,
    title: 'A spoon',
    text: 'Find a spoon.',
    objective,
    rewards: [{ type: 'item', id: 'popcorn', qty: 1 }],
    tier: 'event',
    order: i,
    eventId: 'little-feast',
  })),
  bonus: { light: 1.5, thread: 1.5, hearts: 1.5, xp: 1.5, buttons: 1.5 },
};
const offer: OfferDef = {
  id: 'spoon-box',
  section: 'supplies',
  name: 'Box of Spoons',
  description: 'For the soup.',
  icon: 'treat-basket',
  price: { currency: 'buttons', amount: 40 },
  grants: [{ type: 'item', id: 'popcorn', qty: 2 }],
  dailyCap: 2,
  lifetimeCap: 5,
  eventId: 'little-feast',
  minLevel: 3,
  shortcut: true,
};
const full: LiveConfig = {
  version: 7,
  multipliers: { light: 1, buttons: 1, xp: 1.5, spawn: 1 },
  events: [festival, { ...festival, id: 'every-year', window: { start: '12-28', end: '01-06' } }],
  disabledEvents: ['color-day'],
  disabledSpecies: ['snoozle'],
  offers: [offer, { ...offer, id: 'gold-spoon', price: { currency: 'real', cents: 199 } }],
  hiddenOffers: ['treat-basket'],
  announcements: [{ id: 'hello', title: 'Hello!', body: 'A new page.\nTurn it.', from: 1, to: 2 }],
  apps: {
    ios: { newest: '1.3.0', oldest: '1.1.0' },
    android: { newest: '1.2.9', oldest: '1.1.0' },
    web: { newest: '1.3.0', oldest: '1.3.0' },
  },
  flags: { trades: false },
};

type Path = ReadonlyArray<string | number>;
/** Every place inside of a value, from the outside to the inside. */
function* places(value: unknown, path: Path = []): Generator<{ path: Path; value: unknown }> {
  if (path.length) yield { path, value };
  if (typeof value === 'object' && value !== null)
    for (const [key, inner] of Object.entries(value))
      yield* places(inner, [...path, Array.isArray(value) ? +key : key]);
}
/** A copy of `whole` with something else in one place. undefined takes the field away. */
function changed(whole: unknown, path: Path, value: unknown): unknown {
  const copy = structuredClone(whole);
  // biome-ignore lint/suspicious/noExplicitAny: the way through a value of any form
  const parent = path.slice(0, -1).reduce((at: any, key) => at[key], copy);
  if (value === undefined) delete parent[path.at(-1)!];
  else parent[path.at(-1)!] = value;
  return copy;
}
const kindOf = (value: unknown): string => (Array.isArray(value) ? 'list' : typeof value);

describe('the form of the live settings', () => {
  it('takes everything that is shipped, letter by letter', () => {
    const shipped = live({ events: rawContent.events, offers: rawContent.offers });
    expect(liveSchema.parse(shipped)).toEqual(shipped);
    expect(liveSchema.parse(full)).toEqual(full);
    expect(liveSchema.parse(DEFAULT_LIVE)).toEqual(DEFAULT_LIVE);
  });

  it('refuses another kind of value in every place', () => {
    const wrong: Record<string, unknown[]> = {
      string: [7, true, null, {}, ['x'], ''],
      number: ['5', true, null, {}, [5]],
      boolean: ['true', 0, 1, null, []],
      list: ['x', 7, null, { 0: 'x' }],
      object: ['x', 7, null, [], [{}]],
    };
    // an empty text is not a fault of the form: the check says in words where one is missing
    const maySayNothing = new Set([
      'name',
      'tagline',
      'description',
      'title',
      'text',
      'body',
      'start',
      'end',
      'from',
      'to',
      'newest',
      'oldest',
    ]);
    let tried = 0;
    for (const { path, value } of places(full)) {
      const field = String(path.at(-1));
      for (const other of wrong[kindOf(value)]!) {
        if (other === '' && maySayNothing.has(field)) continue;
        expect(accepts(changed(full, path, other)), `${path.join('.')}: ${JSON.stringify(other)}`).toBe(false);
        tried++;
      }
    }
    expect(tried).toBeGreaterThan(1_000);
  });

  it('refuses a field that it does not know, and one that is missing, wherever it is', () => {
    const optional = new Set(['bonus', 'light', 'thread', 'hearts', 'xp', 'buttons', 'order', 'eventId', 'shortcut']);
    for (const name of ['dailyCap', 'lifetimeCap', 'minLevel', 'element', 'mood', 'rarity', 'ring', 'realm'])
      optional.add(name);
    for (const name of ['speciesId', 'seal', ...Object.keys(festival.theme), ...Object.keys(full.apps)])
      optional.add(name);
    for (const { path, value } of places(full)) {
      const at = path.join('.');
      if (kindOf(value) === 'object') {
        // names of switches are free, their values are not
        const more = at === 'flags' ? { newer: 1 } : { newer: 1, version: undefined };
        expect(accepts(changed(full, path, { ...(value as object), ...more })), `${at}.newer`).toBe(false);
      }
      const isField = typeof path.at(-1) === 'string' && path[0] !== 'flags';
      const mayGo = optional.has(String(path.at(-1))) && path[0] !== 'multipliers' && at !== 'events.0.theme.icon';
      if (isField && !mayGo && path.at(-1) !== 'icon')
        expect(accepts(changed(full, path, undefined)), `without ${at}`).toBe(false);
    }
    expect(accepts({ ...full, apps: { android: 3 } })).toBe(false);
    for (const nothing of [undefined, null, [], 'live', 7, {}]) expect(accepts(nothing)).toBe(false);
  });

  it('has room for a busy year, and an end', () => {
    const many = <T>(length: number, value: (i: number) => T): T[] => Array.from({ length }, (_, i) => value(i));
    const ids = (length: number) => many(length, (i) => `id-${i}`);
    const quests = (length: number) => many(length, () => festival.quests[0]!);
    const news = full.announcements[0]!;
    const lists: Array<[most: number, build: (length: number) => unknown]> = [
      [60, (n) => live({ events: many(n, () => ({ ...festival, quests: [] })) })],
      [40, (n) => live({ events: [{ ...festival, quests: quests(n) }] })],
      [200, (n) => live({ offers: many(n, () => offer) })],
      [20, (n) => live({ offers: [{ ...offer, grants: many(n, () => offer.grants[0]) }] })],
      [20, (n) => live({ announcements: many(n, () => news) })],
      [600, (n) => live({ disabledEvents: ids(n) })],
      [600, (n) => live({ disabledSpecies: ids(n) })],
      [600, (n) => live({ hiddenOffers: ids(n) })],
      [600, (n) => live({ events: [{ ...festival, species: ids(n) }] })],
      [100, (n) => live({ flags: Object.fromEntries(many(n, (i) => [`switch${i}`, true])) })],
      [500, (n) => live({ announcements: [{ ...news, body: 'x'.repeat(n) }] })],
      [500, (n) => live({ events: [{ ...festival, name: 'x'.repeat(n) }] })],
      [80, (n) => live({ hiddenOffers: ['x'.repeat(n)] })],
      [20, (n) => live({ apps: { ios: { newest: 'x'.repeat(n), oldest: '1.0.0' } } })],
    ];
    for (const [most, build] of lists) {
      expect(accepts(build(most)), `${most}: ${JSON.stringify(build(most)).slice(0, 80)}`).toBe(true);
      expect(accepts(build(most + 1)), `${most + 1}: ${JSON.stringify(build(most + 1)).slice(0, 80)}`).toBe(false);
    }
  });

  it('knows which numbers fit into the database and into a date', () => {
    for (const version of [-1, 1.5, 2_147_483_647, 1e300]) expect(accepts(live({ version })), `${version}`).toBe(false);
    expect(accepts(live({ version: 2_147_483_646 }))).toBe(true);
    const news = full.announcements[0]!;
    for (const at of [-1, 0.5, 1e15, 9e99]) {
      expect(accepts(live({ announcements: [{ ...news, from: at }] })), `from ${at}`).toBe(false);
      expect(accepts(live({ announcements: [{ ...news, to: at }] })), `to ${at}`).toBe(false);
    }
    for (const amount of [Number.NaN, Number.POSITIVE_INFINITY, 1_000_001])
      expect(accepts(live({ offers: [{ ...offer, price: { currency: 'buttons', amount } }] })), `${amount}`).toBe(
        false,
      );
    expect(accepts(live({ multipliers: { ...full.multipliers, xp: Number.NaN } }))).toBe(false);
  });

  it('takes ids, colours and names of switches as they are written everywhere, and nothing else', () => {
    const wrong = [
      'Snoozle',
      'snoozle ',
      '-snoozle',
      'snoo_zle',
      '../snoozle',
      "snoozle'--",
      'sno\u0000ozle',
      '__proto__',
    ];
    for (const id of wrong) {
      expect(accepts(live({ disabledSpecies: [id] })), id).toBe(false);
      expect(accepts(live({ events: [{ ...festival, id }] })), id).toBe(false);
      expect(accepts(live({ announcements: [{ ...full.announcements[0], id }] })), id).toBe(false);
    }
    for (const icon of ['https://example.com/a.png', 'a/b', '../a', 'a b', 'javascript:1', '<b>'])
      expect(accepts(live({ offers: [{ ...offer, icon }] })), icon).toBe(false);
    for (const ground of ['red', '#fff', '#gggggg', 'url(x)', '#ffb64800'])
      expect(accepts(live({ events: [{ ...festival, theme: { icon: 'a', ground } }] })), ground).toBe(false);
    for (const name of ['ab', 'Trades', 'with space', 'a.b', 'x'.repeat(42)])
      expect(accepts(live({ flags: JSON.parse(`{"${name}":true}`) })), name).toBe(false);
  });

  it('wants a colour for each part of a floor', () => {
    const floor = (pattern: string, count: number) =>
      live({ events: [{ ...festival, theme: { icon: 'a', floor: { pattern, colours: colours.slice(0, count) } } }] });
    const fits = (pattern: string) => [0, 1, 2, 3, 4].filter((count) => accepts(floor(pattern, count)));
    for (const [pattern, parts] of Object.entries(GROUND_PATTERNS)) expect(fits(pattern), pattern).toEqual([parts]);
    expect(fits('no-such-pattern')).toEqual([]);
  });

  it('leaves nothing in a text that nobody sees, and every emoji whole', () => {
    const said: Array<[typed: string, kept: string]> = [
      ['Hello\u0000 you\u0007', 'Hello  you '],
      // half a character: the database would refuse it
      ['Hello \ud83d', 'Hello '],
      // words that hide from the list of those that we do not write
      ['Hu\u200brry u\u00adp, \u202eyou\u2066 \u3164too\ufeff', 'Hurry up, you too'],
      ['H\u{e0068}urr\u034fy \u2800up\ue000', 'Hurry up'],
      ['Line one\r\nLine two\rLine three\u2028Line four', 'Line one\nLine two\nLine three\nLine four'],
      ['👨‍👩‍👧 ❤️ 👍🏽 🏴󠁧󠁢󠁥󠁮󠁧󠁿 1️⃣ 🏳️‍🌈', '👨‍👩‍👧 ❤️ 👍🏽 🏴󠁧󠁢󠁥󠁮󠁧󠁿 1️⃣ 🏳️‍🌈'],
      ['Camina 500 m: ¡qué bien! “Gracias” — el jardín…', 'Camina 500 m: ¡qué bien! “Gracias” — el jardín…'],
    ];
    const news = full.announcements[0]!;
    for (const [typed, kept] of said) {
      const read = liveSchema.parse(live({ announcements: [{ ...news, title: typed, body: typed }] }));
      expect(read.announcements[0]).toEqual({ ...news, title: kept.replaceAll('\n', ' '), body: kept });
      // a second time there is nothing left to do
      expect(liveSchema.parse(read)).toEqual(read);
    }
  });
});
