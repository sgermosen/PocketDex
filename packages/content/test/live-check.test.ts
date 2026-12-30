/**
 * What the check adds for changes that people type into the console: what may be sold and given away, and the words of every
 * language. Windows, bonuses, multipliers and announcements are tested where they come from, in apps/admin/test/check.test.ts.
 */
import type { Announcement, EventDef, Grant, LiveConfig, OfferDef, QuestDef } from '@game/core';
import { BALANCE, DAY, DEFAULT_LIVE } from '@game/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkLive, FORBIDDEN_WORDS, forbiddenWord, rawContent } from '../src/index.ts';
import { first } from './support/break.ts';

// one look at all festivals and offers takes a tenth of a second, and on a busy machine much longer
vi.setConfig({ testTimeout: 20_000 });

const NOW = Date.UTC(2027, 2, 10, 9);
const check = (patch: Partial<LiveConfig>) => checkLive({ ...DEFAULT_LIVE, version: 7, ...patch }, rawContent, NOW);
const say = (problems: Array<{ where: string; message: string }>): string[] =>
  problems.map((p) => `${p.where}: ${p.message}`);
const errors = (patch: Partial<LiveConfig>): string[] => say(check(patch).errors);
const warnings = (patch: Partial<LiveConfig>): string[] => say(check(patch).warnings);

const itemWith = (effect: string): string => first(rawContent.items, (i) => i.effect.type === effect).id;
const someone = first(rawContent.species, (s) => !s.eventId && s.rarity !== 'legendary').id;

describe('what is shipped', () => {
  it('may be published again as a change, every festival and every offer of it', () => {
    const found = check({ events: rawContent.events, offers: rawContent.offers });
    expect(say(found.errors)).toEqual([]);
    expect(say(found.warnings).filter((text) => !/in English for everybody/.test(text))).toEqual([]);
  });

  it.each(rawContent.events.map((e) => e.id))('may do without %s for a year', (id) => {
    expect(check({ disabledEvents: [id] })).toEqual({ errors: [], warnings: [] });
  });

  // docs/DEPLOYMENT.md, "Emergency switches": whoever needs one of them has no time to argue
  it('can be switched off in an emergency: every product at once, any creature, and a festival with all its creatures', () => {
    expect(check({ hiddenOffers: rawContent.offers.map((o) => o.id) })).toEqual({ errors: [], warnings: [] });
    const homes = [...rawContent.realms, ...rawContent.events];
    for (const { id } of homes) {
      const someone = first(rawContent.species, (s) => (s.eventId ?? s.realm) === id);
      expect(check({ disabledSpecies: [someone.id] }), someone.id).toEqual({ errors: [], warnings: [] });
    }
    const { id, species } = rawContent.events[0]!;
    expect(check({ disabledEvents: [id], disabledSpecies: species })).toEqual({ errors: [], warnings: [] });
    expect(errors({ disabledSpecies: species })).toEqual([
      `festival ${id}: has no creatures that may appear, so its share of wild creatures must be 0`,
    ]);
  });
});

describe('an offer', () => {
  /** Nothing in it is missing somewhere else when a test takes it out. */
  const forButtons = first(
    rawContent.offers,
    (o) => o.price.currency === 'buttons' && o.grants.every((g) => g.type === 'item'),
  );
  const forMoney = first(rawContent.offers, (o) => o.price.currency === 'real' && !o.shortcut);
  const shortcut = first(rawContent.offers, (o) => o.price.currency === 'real' && !!o.shortcut);
  const look = first(forMoney.grants, (g) => g.type === 'cosmetic');
  const offer = (from: OfferDef, patch: Partial<OfferDef>) => ({ offers: [{ ...from, ...patch }] });
  const at = (o: OfferDef): string => `offer ${o.id}: `;

  it.each<[string, Grant]>([
    ['the Keeper Pass', { type: 'pass', days: 30 }],
    ['a creature', { type: 'creature', speciesId: someone }],
    ['a creature to meet', { type: 'meet', speciesId: someone }],
    ['a seed with a creature in it', { type: 'seed', speciesId: someone, meters: 1500 }],
  ])('for buttons never gives %s: one person alone could hand it to everybody', (what, grant) => {
    expect(errors(offer(forButtons, { grants: [grant] }))).toEqual([
      `${at(forButtons)}gives ${what} for buttons: for something that large, two people of the team have to agree`,
    ]);
    // not even as one of several things
    expect(errors(offer(forButtons, { grants: [...forButtons.grants, grant] }))).toHaveLength(1);
  });

  it('for buttons may give a look, a dream pot, and things that are simply counted', () => {
    const grants: Grant[] = [
      { type: 'cosmetic', id: look.type === 'cosmetic' ? look.id : '' },
      { type: 'pot' },
      { type: 'item', id: itemWith('treat'), qty: BALANCE.support.items },
      { type: 'thread', amount: BALANCE.support.amount },
    ];
    expect(errors(offer(forButtons, { grants }))).toEqual([]);
  });

  it('never gives so much at once that it would be a present', () => {
    const { items, amount } = BALANCE.support;
    const message = `gives more than one person may give alone: at most ${items} items, and ${amount} each of buttons, thread, Light and experience`;
    const treat = itemWith('treat');
    const large: Grant[][] = [
      [{ type: 'item', id: treat, qty: items + 1 }],
      [
        { type: 'item', id: treat, qty: items },
        { type: 'item', id: itemWith('ride'), qty: 1 },
      ],
      [{ type: 'thread', amount: amount + 1 }],
      [
        { type: 'light', amount },
        { type: 'light', amount: 1 },
      ],
      [{ type: 'xp', amount: 1_000_000 }],
    ];
    for (const grants of large)
      expect(errors(offer(forButtons, { grants, price: { currency: 'buttons', amount: 1 } }))).toEqual([
        at(forButtons) + message,
      ]);
    expect(errors(offer(shortcut, { grants: [{ type: 'item', id: itemWith('ride'), qty: items + 1 }] }))).toEqual([
      at(shortcut) + message,
    ]);
  });

  it('gives something', () => {
    expect(errors(offer(forButtons, { grants: [] }))).toEqual([`${at(forButtons)}gives nothing`]);
    expect(errors(offer(shortcut, { grants: [] }))).toEqual([`${at(shortcut)}gives nothing`]);
  });

  it('never leaves anything to luck, also not for buttons', () => {
    for (const effect of ['seed', 'memory']) {
      const id = itemWith(effect);
      expect(errors(offer(forButtons, { grants: [{ type: 'item', id, qty: 1 }] }))).toEqual([
        `${at(forButtons)}sells "${id}", which is left to luck: random content is never sold`,
      ]);
      expect(errors(offer(shortcut, { grants: [{ type: 'item', id, qty: 1 }] }))).toHaveLength(1);
    }
  });

  it('never turns a few buttons into many', () => {
    expect(errors(offer(forButtons, { grants: [{ type: 'buttons', amount: 500 }] }))).toEqual([
      `${at(forButtons)}sells buttons for buttons`,
    ]);
  });

  it.each<[string, Grant]>([
    ['a creature', { type: 'creature', speciesId: someone }],
    ['a creature to meet', { type: 'meet', speciesId: someone }],
    ['a seed with a creature in it', { type: 'seed', speciesId: someone, meters: 1500 }],
    ['a dream pot', { type: 'pot' }],
    [`"${itemWith('treat')}"`, { type: 'item', id: itemWith('treat'), qty: 1 }],
    [`"${itemWith('glowup')}"`, { type: 'item', id: itemWith('glowup'), qty: 1 }],
  ])('for money never gives %s', (what, grant) => {
    expect(errors(offer(forMoney, { grants: [...forMoney.grants, grant] }))).toEqual([
      `${at(forMoney)}sells ${what} for money: only looks, the Keeper Pass and a way through a rainy day are sold`,
    ]);
  });

  it('for money that sells progress is refused in the words of the content check, and only once', () => {
    for (const type of ['buttons', 'thread', 'light', 'xp'] as const)
      expect(errors(offer(forMoney, { grants: [...forMoney.grants, { type, amount: 5 }] }))).toEqual([
        `${at(forMoney)}sells progress for money`,
      ]);
    expect(errors(offer(forMoney, { grants: [...forMoney.grants, { type: 'item', id: 'nothing', qty: 1 }] }))).toEqual([
      `${at(forMoney)}gives an unknown item "nothing"`,
    ]);
  });

  it('costs a whole number above 0', () => {
    for (const amount of [0, -5, 0.5, 99.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const message = 'needs a price that is a whole number above 0';
      expect(errors(offer(forButtons, { price: { currency: 'buttons', amount } }))).toEqual([at(forButtons) + message]);
      expect(errors(offer(forMoney, { price: { currency: 'real', cents: amount } }))).toEqual([at(forMoney) + message]);
    }
    expect(errors(offer(forButtons, { price: { currency: 'buttons', amount: 1 } }))).toEqual([]);
  });

  it('keeps the price that it has in the stores', () => {
    const message = `${at(forMoney)}has another price than in the stores`;
    const cents = forMoney.price.currency === 'real' ? forMoney.price.cents : 0;
    for (const other of [cents - 1, cents + 1, 1, cents * 100])
      expect(errors(offer(forMoney, { price: { currency: 'real', cents: other } }))).toEqual([message]);
    // nor does it move to the shelves for buttons, where a child could take it
    const moved = offer(forMoney, { price: { currency: 'buttons', amount: 100 }, section: 'wardrobe' });
    expect(errors(moved)).toEqual([message]);
    expect(check(offer(forMoney, { description: 'The same thing in other words.' }))).toEqual({
      errors: [],
      warnings: [],
    });
  });

  it('for money that the stores do not know yet comes with a warning', () => {
    const message = 'has to exist in both stores first';
    const fresh = offer(forMoney, { id: 'family-new-hat', grants: [look], price: { currency: 'real', cents: 299 } });
    expect(errors(fresh)).toEqual([]);
    expect(warnings(fresh)).toEqual([`offer family-new-hat: ${message}`]);
    // the stores do not know one that has cost buttons so far, either
    const moved = offer(forButtons, { price: { currency: 'real', cents: 99 }, section: 'family' });
    expect(warnings(moved)).toEqual([at(forButtons) + message]);
    expect(warnings(offer(forButtons, { price: { currency: 'buttons', amount: 5 } }))).toEqual([]);
  });
});

describe('the quests of a festival', () => {
  const festival = first(rawContent.events, (e) => e.quests.length > 1);
  const own = festival.species[0]!;
  const guest = first(rawContent.events, (e) => e.id !== festival.id).species[0]!;
  /** The first quest, so that the last one still leads to the legend. */
  const quest = first(festival.quests, (q) => q.order === 1);
  const changed = (patch: Partial<QuestDef>): { events: EventDef[] } => ({
    events: [{ ...festival, quests: festival.quests.map((q) => (q.id === quest.id ? { ...q, ...patch } : q)) }],
  });
  const at = `quest ${quest.id}: `;
  const { items, amount } = BALANCE.support;

  it.each<[string, Grant]>([
    ['the Keeper Pass', { type: 'pass', days: 1 }],
    ['a creature', { type: 'creature', speciesId: own }],
    ['a dream pot', { type: 'pot' }],
  ])('never give %s: that is large for a single player already', (what, grant) => {
    expect(errors(changed({ rewards: [grant] }))).toEqual([
      `${at}gives ${what}: for something that large, two people of the team have to agree`,
    ]);
  });

  it('lead to creatures of this festival only', () => {
    for (const type of ['meet', 'seed'] as const) {
      const to = (speciesId: string): Grant =>
        type === 'meet' ? { type, speciesId } : { type, speciesId, meters: 800 };
      expect(errors(changed({ rewards: [to(own)] }))).toEqual([]);
      for (const id of [guest, someone])
        expect(errors(changed({ rewards: [to(id)] }))).toEqual([
          `${at}gives "${id}", which does not belong to ${festival.id}`,
        ]);
      expect(errors(changed({ rewards: [to('nobody')] }))).toEqual([`${at}gives an unknown creature "nobody"`]);
    }
  });

  it('give together as much as one person of the team may give alone, and not a button more', () => {
    const treat = itemWith('treat');
    const [last] = [...festival.quests].sort((a, b) => b.order! - a.order!);
    const legend = first(last!.rewards, (g) => g.type === 'meet');
    /** The first quest gives `rewards`, all others nothing but the way to the legend. */
    const giving = (rewards: Grant[], more: Grant[] = []) => ({
      events: [
        {
          ...festival,
          quests: festival.quests.map((q) => ({
            ...q,
            rewards: q.id === quest.id ? rewards : q === last ? [legend, ...more] : [],
          })),
        },
      ],
    });
    const most: Grant[] = [
      { type: 'buttons', amount },
      { type: 'thread', amount },
      { type: 'light', amount },
      { type: 'xp', amount },
      { type: 'item', id: treat, qty: items - 1 },
      { type: 'item', id: itemWith('seed'), qty: 1 },
    ];
    // the looks of this festival are missing now, and the content check says so
    const isAboutMuch = (text: string): boolean => text.includes('more than one person');
    expect(errors(giving(most)).filter(isAboutMuch)).toEqual([]);
    const message = `festival ${festival.id}: gives more than one person may give alone: at most ${items} items, and ${amount} each of buttons, thread, Light and experience`;
    const oneMore: Grant[] = [
      { type: 'buttons', amount: 1 },
      { type: 'thread', amount: 1 },
      { type: 'light', amount: 1 },
      { type: 'xp', amount: 1 },
      { type: 'item', id: treat, qty: 1 },
    ];
    for (const grant of oneMore) {
      expect(errors(giving([...most, grant])).filter(isAboutMuch), grant.type).toEqual([message]);
      // nor in another quest of the same festival
      expect(errors(giving(most, [grant])).filter(isAboutMuch), grant.type).toEqual([message]);
    }
  });

  it('belong to it, so that none of them fills the button card or counts for another one', () => {
    const message = `${at}is not marked as a quest of ${festival.id}`;
    expect(errors(changed({ tier: 'walk' }))).toEqual([message]);
    expect(errors(changed({ eventId: 'another-one' }))).toEqual([message]);
    expect(errors(changed({ eventId: undefined }))).toEqual([message]);
  });
});

describe('an id', () => {
  it('belongs to one festival, one offer and one piece of news', () => {
    const [festival, offer] = [rawContent.events[0]!, rawContent.offers[0]!];
    const news: Announcement = { id: 'hello', title: 'Hello!', body: 'A new page.', from: NOW, to: NOW + DAY };
    expect(errors({ events: [festival, { ...festival }, festival] })).toEqual([
      `festival ${festival.id}: exists twice`,
    ]);
    expect(errors({ offers: [offer, rawContent.offers[1]!, { ...offer }] })).toEqual([
      `offer ${offer.id}: exists twice`,
    ]);
    expect(errors({ announcements: [news, { ...news, title: 'Bye!' }] })).toEqual(['announcement hello: exists twice']);
    expect(errors({ announcements: [news, { ...news, id: 'bye' }] })).toEqual([]);
  });
});

describe('words', () => {
  const festival = rawContent.events[0]!;
  const offer = rawContent.offers[0]!;
  const quest = festival.quests[0]!;
  const announcement = (patch: Partial<Announcement>): Partial<LiveConfig> => ({
    announcements: [{ id: 'hello', title: 'Hello!', body: 'A new page.', from: NOW, to: NOW + DAY, ...patch }],
  });
  const withQuest = (patch: Partial<QuestDef>): Partial<LiveConfig> => ({
    events: [{ ...festival, quests: [{ ...quest, ...patch }, ...festival.quests.slice(1)] }],
  });

  it('of the English list are refused in news, festivals, quests and offers', () => {
    const bad = 'Hurry up!';
    const message = 'uses "Hurry up", which is on the list of forbidden words: it puts pressure on people';
    expect(errors(announcement({ title: bad }))).toEqual([`announcement "Hurry up!" title: ${message}`]);
    expect(errors(announcement({ body: bad }))).toEqual([`announcement "Hello!" text: ${message}`]);
    expect(errors({ events: [{ ...festival, tagline: bad }] })).toEqual([
      `festival ${festival.id} tagline: ${message}`,
    ]);
    expect(errors(withQuest({ text: bad }))).toEqual([`quest ${quest.id} text: ${message}`]);
    expect(errors({ offers: [{ ...offer, name: bad }] })).toEqual([`offer ${offer.id} name: ${message}`]);
  });

  it('of the other lists are refused in the same places, because everybody reads them', () => {
    const bad = '¡Date prisa!';
    const message = 'uses "Date prisa", which is on the Spanish list of forbidden words: it puts pressure on people';
    expect(errors(announcement({ title: bad }))).toEqual([`announcement "${bad}" title: ${message}`]);
    expect(errors(announcement({ body: bad }))).toEqual([`announcement "Hello!" text: ${message}`]);
    for (const part of ['name', 'tagline', 'description'] as const)
      expect(errors({ events: [{ ...festival, [part]: bad }] })).toEqual([
        `festival ${festival.id} ${part}: ${message}`,
      ]);
    for (const part of ['title', 'text'] as const)
      expect(errors(withQuest({ [part]: bad }))).toEqual([`quest ${quest.id} ${part}: ${message}`]);
    for (const part of ['name', 'description'] as const)
      expect(errors({ offers: [{ ...offer, [part]: bad }] })).toEqual([`offer ${offer.id} ${part}: ${message}`]);
  });

  it('that somebody only hears in a name count in every language, too', () => {
    expect(errors({ events: [{ ...festival, name: 'Mojabunda' }] })).toEqual([
      `festival ${festival.id} name: lets people hear "Mojab", and that is a rude word in some countries`,
    ]);
  });

  it('about secrets have no place in news: children read along', () => {
    expect(errors(announcement({ body: 'Tell us your secret!' }))).toEqual([
      'announcement "Hello!" text: uses "secret", which is on the list of forbidden words: it speaks about secrets',
    ]);
    expect(errors(announcement({ title: 'Un secreto' }))).toEqual([
      'announcement "Un secreto" title: uses "secreto", which is on the Spanish list of forbidden words: it speaks about secrets',
    ]);
    // a secret sauce in a festival is fine, as in the shipped ones
    expect(errors({ events: [{ ...festival, tagline: 'With the secret sauce of Nana' }] })).toEqual([]);
  });

  it.each([
    'https://somewhere.example/win',
    'www.somewhere',
    'somewhere.com',
    'SOMEWHERE.COM',
    'my-page.co.uk,',
    'peligro.es!',
    't.me/somebody',
    'http://192.0.2.1',
    'somebody@home',
    '(somebody@home.example)',
    '612345678',
    '+34 612 345 678',
    '(555) 123-4567',
    '+49 (0) 30 1234567',
    '0900/123.456',
    '٠١٢٣ ٤٥٦ ٧٨٩',
  ])('never lead to a stranger: %s', (way) => {
    const message = `contains "${way}": addresses and telephone numbers do not belong here, because nobody sees whose they are`;
    expect(errors(announcement({ body: `Write to ${way} now` }))).toEqual([`announcement "Hello!" text: ${message}`]);
  });

  it('with an address are refused wherever somebody can type them', () => {
    const bad = 'Look at evil.example';
    const message =
      'contains "evil.example": addresses and telephone numbers do not belong here, because nobody sees whose they are';
    expect(errors(announcement({ title: bad }))).toEqual([`announcement "${bad}" title: ${message}`]);
    for (const part of ['name', 'tagline', 'description'] as const)
      expect(errors({ events: [{ ...festival, [part]: bad }] })).toEqual([
        `festival ${festival.id} ${part}: ${message}`,
      ]);
    for (const part of ['title', 'text'] as const)
      expect(errors(withQuest({ [part]: bad }))).toEqual([`quest ${quest.id} ${part}: ${message}`]);
    for (const part of ['name', 'description'] as const)
      expect(errors({ offers: [{ ...offer, [part]: bad }] })).toEqual([`offer ${offer.id} ${part}: ${message}`]);
  });

  it.each([
    'On Tuesday the globes sleep from 2.30 to 3.15 in the morning.',
    'From 10.30am on, 1.5.2027 at the latest.',
    'Version 1.4.2 is here, for 4.99 as always, e.g. for tablets.',
    'En EE.UU. abre a las 9.00 h, p. ej. el martes… ¡y ya!',
    'From 10/03/2027 to 12-03-2027, or 2027-03-10 – 2027-03-12.',
    'After 1.000.000 steps: 5, 4, 3, 2, 1, 0, 1, 2, 3, 4, 5!',
  ])('with points and numbers in them stay what they are: %s', (body) => {
    expect(errors(announcement({ body }))).toEqual([]);
  });

  it('are compared with every list that there is', () => {
    const others = Object.keys(FORBIDDEN_WORDS).filter((language) => language !== 'en');
    expect(others.length).toBeGreaterThan(0);
    for (const language of others) {
      const list = Object.values(FORBIDDEN_WORDS[language]!).flat();
      // some words stand on several lists, and then the English one would be enough
      const own = first(list, (entry) => /^\p{L}+( \p{L}+)*$/u.test(entry) && !forbiddenWord(entry, 'en'));
      const name = new Intl.DisplayNames(['en'], { type: 'language' }).of(language);
      expect(errors(announcement({ body: `Yes ${own}.` })).join(), language).toContain(`on the ${name} list`);
    }
  });
});

describe('a phone', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads the content although it cannot name languages', async () => {
    vi.resetModules();
    vi.stubGlobal('Intl', Object.create(Intl, { DisplayNames: { value: undefined } }));
    expect(() => new Intl.DisplayNames(['en'], { type: 'language' })).toThrow();
    const loaded = await import('../src/index.ts');
    expect(loaded.content.species.length).toBe(rawContent.species.length);
  });
});
