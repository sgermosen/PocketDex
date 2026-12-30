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
const treat = itemWith('treat');

const isLook = (g: Grant): g is Extract<Grant, { type: 'cosmetic' }> => g.type === 'cosmetic';
const looksFor = (currency: 'buttons' | 'real') =>
  rawContent.offers.filter((o) => o.price.currency === currency).flatMap((o) => o.grants.filter(isLook));
const look = looksFor('buttons')[0]!;
const paidLook = looksFor('real')[0]!;

const { items, amount } = BALANCE.support;
const TOO_MUCH = `more than one person may give alone: at most ${items} items and looks, and ${amount} each of buttons, thread, Light and experience`;
const SOLD = 'only looks, the Keeper Pass and Cloud Rides are sold';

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
  const basket = first(
    rawContent.offers,
    (o) => o.price.currency === 'buttons' && !o.dailyCap && o.grants.every((g) => g.type === 'item'),
  );
  /** What is not as shipped needs a limit. */
  const forButtons = { ...basket, dailyCap: 1 };
  const forMoney = first(rawContent.offers, (o) => o.price.currency === 'real' && !o.shortcut);
  const shortcut = first(rawContent.offers, (o) => o.price.currency === 'real' && !!o.shortcut);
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

  it('for buttons may give looks and things that are simply counted', () => {
    const grants: Grant[] = [look, { type: 'item', id: treat, qty: items - 1 }, { type: 'thread', amount }];
    expect(errors(offer(forButtons, { grants }))).toEqual([]);
  });

  it('for buttons never gives a look that families pay for', () => {
    expect(errors(offer(forButtons, { grants: [paidLook] }))).toEqual([
      `${at(forButtons)}gives "${paidLook.id}" for buttons, which is sold for money`,
    ]);
  });

  it('for buttons needs a limit: a small present that somebody takes sixty times is a large one', () => {
    const message = `${at(basket)}can be bought so often that it gives on one day ${TOO_MUCH}`;
    const three: Grant = { type: 'item', id: treat, qty: 3 };
    const half: Grant = { type: 'thread', amount: amount / 2 };
    const refused = (grant: Grant, limits: Pick<OfferDef, 'dailyCap' | 'lifetimeCap'>): string[] =>
      errors(offer(basket, { price: { currency: 'buttons', amount: 1 }, grants: [grant], ...limits }));
    for (const grant of [three, half, { ...three, qty: 1 }]) expect(refused(grant, {})).toEqual([message]);
    expect(refused(three, { dailyCap: 3 })).toEqual([]);
    expect(refused(three, { dailyCap: 4 })).toEqual([message]);
    expect(refused(half, { dailyCap: 2 })).toEqual([]);
    expect(refused(half, { dailyCap: 3 })).toEqual([message]);
    // the one for good is enough as well
    expect(refused(three, { lifetimeCap: 3 })).toEqual([]);
    expect(refused(three, { lifetimeCap: 4 })).toEqual([message]);
    expect(refused(three, { dailyCap: 100, lifetimeCap: 3 })).toEqual([]);
    expect(refused(three, { dailyCap: 3, lifetimeCap: 100 })).toEqual([]);
    // nobody can buy a look twice
    expect(refused(look, {})).toEqual([]);
  });

  it('for buttons keeps its shipped limit as long as nobody gets more for less', () => {
    const cost = basket.price.currency === 'buttons' ? basket.price.amount : 0;
    const price = (n: number) => ({ price: { currency: 'buttons', amount: n } }) as const;
    for (const patch of [{}, { name: 'Basket of the week' }, price(cost), price(cost + 1), { dailyCap: 3 }])
      expect(errors(offer(basket, patch))).toEqual([]);
    const message = `${at(basket)}can be bought so often that it gives on one day ${TOO_MUCH}`;
    const more: Grant[] = [...basket.grants, { type: 'item', id: treat, qty: 1 }];
    for (const patch of [price(cost - 1), { grants: more }, { grants: basket.grants.slice(1) }])
      expect(errors(offer(basket, patch))).toEqual([message]);

    const jar = first(
      rawContent.offers,
      (o) => o.price.currency === 'buttons' && !!o.dailyCap && o.grants.length === 1,
    );
    expect(errors(offer(jar, { dailyCap: jar.dailyCap! - 1 }))).toEqual([]);
    expect(errors(offer(jar, { dailyCap: items }))).toEqual([]);
    for (const dailyCap of [items + 1, undefined])
      expect(errors(offer(jar, { dailyCap }))).toEqual([
        `${at(jar)}can be bought so often that it gives on one day ${TOO_MUCH}`,
      ]);
  });

  it('sells a dream pot on the shipped terms only: one too many turns into buttons', () => {
    const pot = first(rawContent.offers, (o) => o.grants.some((g) => g.type === 'pot'));
    const cost = pot.price.currency === 'buttons' ? pot.price.amount : 0;
    const price = (n: number) => ({ price: { currency: 'buttons', amount: n } }) as const;
    expect(errors(offer(pot, { name: 'A pot for spring', ...price(cost + 1) }))).toEqual([]);
    const message =
      'gives a dream pot on other terms than the shipped offers: for something that large, two people of the team have to agree';
    const easier: Array<Partial<OfferDef>> = [
      price(cost - 1),
      { lifetimeCap: undefined },
      { lifetimeCap: 2 },
      { grants: [...pot.grants, look] },
      { id: 'one-more-pot' },
    ];
    for (const patch of easier) expect(errors(offer(pot, patch))).toEqual([at({ ...pot, ...patch }) + message]);
  });

  it('never comes with so many others that they are a large present together', () => {
    const small = (id: string, qty: number): OfferDef => ({
      ...forButtons,
      id,
      grants: [{ type: 'item', id: treat, qty }],
    });
    const shipped = rawContent.offers.filter((o) => o.price.currency === 'buttons');
    const most = [small('one', items / 2), small('two', items / 2)];
    // what is shipped takes no room
    expect(errors({ offers: [...shipped, ...most] })).toEqual([]);
    expect(errors({ offers: [...most, small('three', 1)] })).toEqual([
      `new offers for buttons: give together on one day ${TOO_MUCH}`,
    ]);
    // one that is refused already is not the fault of the others
    expect(errors({ offers: [...most, small('three', items + 1)] })).toEqual([`offer three: gives ${TOO_MUCH}`]);
    // nobody can buy what is hidden: whoever takes one out of the shop gets its room
    expect(errors({ offers: [...most, small('three', 1)], hiddenOffers: ['one'] })).toEqual([]);
  });

  it('never gives so much at once that it would be a present', () => {
    const message = `gives ${TOO_MUCH}`;
    const large: Grant[][] = [
      [{ type: 'item', id: treat, qty: items + 1 }],
      [
        { type: 'item', id: treat, qty: items },
        { type: 'item', id: itemWith('ride'), qty: 1 },
      ],
      [{ type: 'item', id: treat, qty: items }, look],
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
      expect(errors(offer(shortcut, { grants: [...shortcut.grants, { type: 'item', id, qty: 1 }] }))).toHaveLength(1);
    }
  });

  it('never turns a few buttons into many', () => {
    expect(errors(offer(forButtons, { grants: [{ type: 'buttons', amount }] }))).toEqual([
      `${at(forButtons)}sells buttons for buttons`,
    ]);
  });

  it.each<[string, Grant]>([
    ['a creature', { type: 'creature', speciesId: someone }],
    ['a creature to meet', { type: 'meet', speciesId: someone }],
    ['a seed with a creature in it', { type: 'seed', speciesId: someone, meters: 1500 }],
    ['a dream pot', { type: 'pot' }],
    [`"${treat}"`, { type: 'item', id: treat, qty: 1 }],
    [`"${itemWith('glowup')}"`, { type: 'item', id: itemWith('glowup'), qty: 1 }],
  ])('for money never gives %s', (what, grant) => {
    expect(errors(offer(forMoney, { grants: [...forMoney.grants, grant] }))).toEqual([
      `${at(forMoney)}sells ${what} for money: ${SOLD}`,
    ]);
  });

  it('for money never gives a key, whatever it calls itself', () => {
    const key: Grant = { type: 'item', id: itemWith('gate'), qty: 1 };
    for (const from of [shortcut, forMoney])
      expect(errors(offer(from, { grants: [...from.grants, key] }))).toEqual([
        `${at(from)}sells a key, which opens a gate on a dry day as well: money never replaces a walk`,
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
    expect(errors(moved)).toEqual([message, expect.stringContaining('for buttons, which is sold for money')]);
    expect(check(offer(forMoney, { description: 'The same thing in other words.' }))).toEqual({
      errors: [],
      warnings: [],
    });
  });

  it('for money never gives less than the stores promise', () => {
    const less = (o: OfferDef): string => `${at(o)}gives less than the stores promise`;
    const [rides] = shortcut.grants;
    if (rides?.type !== 'item') throw new Error('The shipped shortcut has changed');
    const withRides = (qty: number) => offer(shortcut, { grants: [{ ...rides, qty }] });
    expect(errors(withRides(rides.qty))).toEqual([]);
    expect(errors(withRides(rides.qty + 1))).toEqual([]);
    expect(errors(withRides(rides.qty - 1))).toEqual([less(shortcut)]);
    const pass = first(rawContent.offers, (o) => o.grants.some((g) => g.type === 'pass'));
    const shorter = pass.grants.map((g) => (g.type === 'pass' ? { ...g, days: g.days - 1 } : g));
    expect(errors(offer(pass, { grants: shorter }))).toEqual([less(pass)]);
    // none of several things is left out
    expect(pass.grants.length).toBeGreaterThan(1);
    for (const gone of pass.grants)
      expect(errors(offer(pass, { grants: pass.grants.filter((g) => g !== gone) })), gone.type).toContain(less(pass));
  });

  it('for money holds what was promised, and not something else of the same kind', () => {
    const looks = first(rawContent.offers, (o) => o.price.currency === 'real' && o.grants.filter(isLook).length > 1);
    // the content check misses the look as well: nobody sells it any more
    expect(errors(offer(looks, { grants: looks.grants.slice(1) }))).toContain(
      `${at(looks)}gives less than the stores promise`,
    );
  });

  it('for money that the stores do not know yet comes with a warning', () => {
    const message = 'has to exist in both stores first';
    const patch = { id: 'family-new-hat', grants: [paidLook], price: { currency: 'real', cents: 299 } } as const;
    const fresh = offer(forMoney, { ...patch, grants: [...patch.grants] });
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
  const last = festival.quests.reduce((a, b) => (b.order! > a.order! ? b : a));
  const legend = first(last.rewards, (g) => g.type === 'meet');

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

  it('give each creature once: ten of the same legend would wait on the map otherwise', () => {
    const again = (id: string): string => `gives "${id}" once more: a festival gives each of its creatures once`;
    const meet: Grant = { type: 'meet', speciesId: own };
    const seed: Grant = { type: 'seed', speciesId: own, meters: 800 };
    const twice: Grant[][] = [
      [meet, meet],
      [meet, seed],
      [seed, meet],
      [seed, seed],
    ];
    for (const rewards of twice) expect(errors(changed({ rewards }))).toEqual([at + again(own)]);
    // nor in two different quests
    expect(errors(changed({ rewards: [legend] }))).toEqual([
      `quest ${last.id}: ${again(legend.type === 'meet' ? legend.speciesId : '')}`,
    ]);
  });

  it('never give a look that families pay for', () => {
    expect(errors(changed({ rewards: [look] }))).toEqual([]);
    expect(errors(changed({ rewards: [paidLook] }))).toEqual([`${at}gives "${paidLook.id}", which is sold for money`]);
  });

  it('give together as much as one person of the team may give alone, and not a button more', () => {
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
    const message = `festival ${festival.id}: gives ${TOO_MUCH}`;
    const oneMore: Grant[] = [
      { type: 'buttons', amount: 1 },
      { type: 'thread', amount: 1 },
      { type: 'light', amount: 1 },
      { type: 'xp', amount: 1 },
      { type: 'item', id: treat, qty: 1 },
      look,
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

describe('festivals that share a day', () => {
  type Window = EventDef['window'];
  const fair = (id: string, window: Window, buttons: number): EventDef => ({
    id,
    name: `Fair ${id}`,
    tagline: 'A day for everybody',
    description: 'Whoever comes brings somebody.',
    window,
    theme: { icon: 'lantern' },
    species: [],
    spawnShare: 0,
    quests: [
      {
        id: `${id}-1`,
        tier: 'event',
        eventId: id,
        order: 1,
        title: 'A small walk',
        text: 'Go for a walk.',
        objective: { kind: 'walk', meters: 100 },
        rewards: [{ type: 'buttons', amount: buttons }],
      },
    ],
  });
  const once = (from: string, to: string): Window => ({ from, to });
  const yearly = (start: string, end: string): Window => ({ start, end });
  const refused = (id: string, ...others: string[]): string =>
    `festival ${id}: gives together with ${others.map((other) => `"Fair ${other}"`).join(', ')} on the same day ${TOO_MUCH}`;
  const half = amount / 2;

  it.each<[string, Window, Window, string[]]>([
    ['the last day of the one', once('2027-05-01', '2027-05-10'), once('2027-05-10', '2027-05-12'), ['b']],
    ['the first day of both', once('2027-05-01', '2027-05-10'), once('2027-05-01', '2027-05-02'), ['a', 'b']],
    ['the same day of every year', yearly('03-01', '03-10'), yearly('03-10', '03-12'), ['b']],
    ['a day after New Year', yearly('12-28', '01-03'), once('2028-01-03', '2028-01-20'), ['b']],
    ['a day of this year', once('2027-02-10', '2027-03-02'), yearly('03-01', '03-05'), ['b']],
    ['a day of the next one', once('2028-05-10', '2029-03-02'), yearly('03-01', '03-05'), ['b']],
    ['a day that comes every four years', once('2027-03-05', '2028-03-01'), yearly('02-29', '02-29'), ['b']],
  ])('give together what one of them may give: %s', (_, a, b, later) => {
    expect(errors({ events: [fair('a', a, half), fair('b', b, half)] })).toEqual([]);
    expect(errors({ events: [fair('a', a, half), fair('b', b, half + 1)] })).toEqual(
      later.map((id) => refused(id, id === 'a' ? 'b' : 'a')),
    );
  });

  it.each<[string, Window, Window]>([
    ['one after the other', once('2027-05-01', '2027-05-09'), once('2027-05-10', '2027-05-12')],
    ['the same days of another year', once('2027-05-01', '2027-05-09'), once('2028-05-01', '2028-05-09')],
    ['every year, one after the other', yearly('03-01', '03-09'), yearly('03-10', '03-12')],
    ['around those that go over New Year', yearly('12-28', '01-03'), once('2028-01-04', '2028-12-27')],
    ['in a year without that day', once('2027-01-05', '2027-12-01'), yearly('02-29', '02-29')],
  ])('are not those that never meet: %s', (_, a, b) => {
    expect(errors({ events: [fair('a', a, amount), fair('b', b, amount)] })).toEqual([]);
  });

  it('are counted by the day, however many there are', () => {
    const a = fair('a', once('2027-05-01', '2027-05-10'), 200);
    const b = fair('b', once('2027-05-05', '2027-05-20'), 200);
    expect(errors({ events: [a, b, fair('c', once('2027-05-11', '2027-05-30'), 200)] })).toEqual([]);
    expect(errors({ events: [a, b, fair('c', once('2027-05-10', '2027-05-30'), 200)] })).toEqual([
      refused('c', 'a', 'b'),
    ]);
    // one that is refused already is not the fault of the others
    expect(errors({ events: [a, fair('b', b.window, amount + 1)] })).toEqual([`festival b: gives ${TOO_MUCH}`]);
  });

  it('are only compared when their days are known: nobody reads about others while the first day is still empty', () => {
    const typing = fair('b', once('', '2027-05-10'), amount);
    expect(errors({ events: [fair('a', once('2027-05-01', '2027-05-10'), amount), typing] })).toEqual([
      'festival b: needs a first and a last day',
    ]);
  });

  it('get the room of one that is switched off', () => {
    const events = [fair('a', yearly('03-01', '03-10'), amount), fair('b', yearly('03-05', '03-12'), amount)];
    expect(errors({ events })).toEqual([refused('b', 'a')]);
    for (const id of ['a', 'b']) expect(errors({ events, disabledEvents: [id] })).toEqual([]);
  });

  it('do not count as long as they give what is shipped, on the shipped days and for the same deed', () => {
    const shipped = rawContent.events[0]!;
    const beside = fair('a', shipped.window, amount);
    const reworded = { ...shipped, tagline: 'A light for everybody' };
    expect(errors({ events: [reworded, beside] })).toEqual([]);
    // nor is it to blame for two others on the same days
    expect(errors({ events: [reworded, beside, fair('b', shipped.window, 1)] })).toEqual([
      refused('a', 'b'),
      refused('b', 'a'),
    ]);
    const easier = shipped.quests.map((q) => ({ ...q, objective: { kind: 'walk', meters: 1 } as const }));
    const [quest, ...others] = shipped.quests;
    const richer = [{ ...quest!, rewards: [...quest!.rewards, { type: 'buttons', amount: 1 } as const] }, ...others];
    const shorter = 'start' in shipped.window ? { ...shipped.window, end: shipped.window.start } : shipped.window;
    for (const patch of [{ quests: easier }, { quests: richer }, { window: shorter }])
      expect(errors({ events: [{ ...shipped, ...patch }, beside] })).toContain(
        `festival ${shipped.id}: gives together with "Fair a" on the same day ${TOO_MUCH}`,
      );
    // a year full of presents on one day: the same walk would count twelve times
    const today = rawContent.events.map((e) => ({ ...e, window: once('2027-05-01', '2027-05-20') }));
    expect(errors({ events: today })).toHaveLength(today.length);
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

describe('the versions of the app', () => {
  const on = (apps: LiveConfig['apps']): LiveConfig => ({ ...DEFAULT_LIVE, version: 7, apps });
  const from = (published: LiveConfig['apps'], apps: LiveConfig['apps']) => {
    const { errors, warnings } = checkLive(on(apps), rawContent, NOW, on(published));
    return { errors: say(errors), warnings: say(warnings) };
  };
  const ios = (newest: string, oldest: string): LiveConfig['apps'] => ({ ios: { newest, oldest } });
  const FINE = { errors: [], warnings: [] };

  it('may be missing, and may stay as they are', () => {
    expect(from({}, {})).toEqual(FINE);
    expect(from(ios('1.10.0', '1.9.0'), ios('1.10.0', '1.9.0'))).toEqual(FINE);
    // somebody else has published numbers, and this one takes them away: nobody is too old any more
    expect(from(ios('1.10.0', '1.9.0'), {})).toEqual(FINE);
  });

  it('take a newer one that is in the store without a question', () => {
    expect(from(ios('1.2.0', '1.0.0'), ios('1.3.0', '1.0.0'))).toEqual(FINE);
  });

  it('ask when phones stop saving because of it, each time that the oldest one grows', () => {
    const asks = (version: string, phone = 'iPhone and iPad'): string =>
      `oldest version for ${phone}: becomes ${version}. Phones with an older version stop saving to our server. Is the new one in both stores for two weeks?`;
    expect(from(ios('1.10.0', '1.9.0'), ios('1.10.0', '1.10.0'))).toEqual({ errors: [], warnings: [asks('1.10.0')] });
    expect(from({}, ios('1.0.0', '1.0.0')).warnings).toEqual([asks('1.0.0')]);
    const both = { ...ios('1.3.0', '1.2.0'), android: { newest: '1.2.9', oldest: '1.2.0' } };
    expect(from(ios('1.3.0', '1.2.0'), both).warnings).toEqual([asks('1.2.0', 'Android')]);
    // back again is the way out of a mistake
    expect(from(ios('1.10.0', '1.10.0'), ios('1.10.0', '1.9.0'))).toEqual(FINE);
  });

  it('never ask for an app that nobody can get', () => {
    expect(from({}, ios('1.9.0', '1.10.0')).errors).toEqual([
      'oldest version for iPhone and iPad: is above 1.9.0: nobody could get an app that is new enough',
    ]);
  });

  it('are real ones: what a phone cannot compare is refused', () => {
    const message = 'needs three numbers, for example 1.2.0';
    for (const wrong of ['', '1.2', 'v1.2.0', '1.2.0 ', '0.0.0', 'newest', '1.2.0-beta']) {
      expect(from({}, ios('1.2.0', wrong)).errors, wrong).toEqual([`oldest version for iPhone and iPad: ${message}`]);
      expect(from({}, ios(wrong, '1.2.0')).errors, wrong).toEqual([`newest version for iPhone and iPad: ${message}`]);
      expect(from({}, { android: { newest: wrong, oldest: wrong } }).errors, wrong).toEqual([
        `newest version for Android: ${message}`,
        `oldest version for Android: ${message}`,
      ]);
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
