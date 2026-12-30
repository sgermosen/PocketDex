/**
 * Two more afternoons, both of grown-ups. How a walk is played with fingers stands in support/whole-walk.ts, and how letters are read in support/leaks.ts.
 */
import { content } from '@game/content';
import type { AtlasPack, PersonalSpawn, SpeciesId } from '@game/core';
import { BALANCE, DAY, effectOn, execute } from '@game/core';
import type { PlacedGlobe } from '@game/globe';
import { encodeShare, packsFor } from '@game/globe';
import { signUp } from './support/family.ts';
import type { Game, Size } from './support/game.ts';
import { expect, test } from './support/game.ts';
import type { Letter } from './support/leaks.ts';
import { commandsIn, placesIn, readLetters, squareOf } from './support/leaks.ts';
import { urls } from './support/ports.mjs';
import { englishOn } from './support/tongue.ts';
import {
  afterAllNotes,
  become,
  choose,
  comfortTheFirst,
  everythingIsTold,
  hearTheStory,
  known,
  lookBack,
  meet,
  noCountdown,
  part,
  playerOf,
  remember,
  sayHello,
  tellTheDay,
  toTheFire,
  toTheHandshake,
  turnTheFirstPage,
  twoThumbs,
  wake,
  walkAlone,
  walkToSomebody,
} from './support/whole-walk.ts';

/**
 * Who comes along is luck, and what lies on the table, too. This one comes for certain, by itself and for as much Light as everybody of its kind,
 * and among its first charms is one that it does not like.
 */
async function comesAlong(game: Game, who: SpeciesId): Promise<void> {
  const { player, now, tz } = await game.do((g) => ({ ...g.state(), now: g.now(), tz: g.services.clock.tz() }));
  const spawn = (id: string): PersonalSpawn => ({
    ...{ id, speciesId: who, kind: 'walkby', ring: 0, prismatic: false, size: 'normal', placeSeed: 7 },
    ...{ bornAt: now, expiresAt: now + DAY },
  });
  const grumblesAtFirst = (id: string): boolean => {
    const hello = { type: 'purify.start', from: { kind: 'personal', id }, mode: 'steps' } as const;
    const met = execute({ ...player, personal: [spawn(id)] }, hello, { now, tz, content });
    if (!met.ok) throw new Error(met.message);
    return met.state.encounter!.charms.some((charm) => effectOn(charm, known(who)) === 'prickly');
  };
  let number = 36 ** 4;
  while (!grumblesAtFirst(`p${number.toString(36)}`)) number++;
  await game.do((g, [species, id]) => g.call(species, { id }), [who, `p${number.toString(36)}`] as const);
  // somebody who waits at a place around here may stand nearer. A few steps on they are left behind
  const closest = () =>
    game.do((g, reach) => {
      const { near, pos } = g.stores.world.getState();
      const isHere = ({ from, pos: { x, y } }: (typeof near)[number]) =>
        from.kind === 'personal' || Math.hypot(x - pos.x, y - pos.y) <= reach;
      return near.find(isHere)?.spawn.speciesId;
    }, BALANCE.reach.interactM);
  for (let steps = 0; steps < 30 && (await closest()) !== who; steps++) await game.do((g) => g.walk(10, 45));
}

test('a grown-up alone, in Spanish: somebody needs a little walk, and the second hello is free', async ({ game }) => {
  test.slow();
  const memory = await remember(game);
  const look = async (name: string, also: Size[] = []) => {
    expect(await englishOn(game), `still English: ${name}`).toEqual([]);
    await game.picture(`alone-${name}`, { languages: ['es'], also });
  };
  const ALL: Size[] = ['small', 'tablet'];
  await game.open({ as: 'new' });
  await part(game, 'welcome-language').click();
  await game.tap('Español');
  await wake(game);
  await look('01-who-plays');
  await become(game, 'adult');
  await hearTheStory(game);
  await look('02-friends');
  await choose(game, 'snoozle');
  await comfortTheFirst(game, 'snoozle');
  await look('03-first-page');
  await turnTheFirstPage(game);
  await look('04-door');
  await toTheHandshake(game);
  await look('05-handshake', ALL);
  await walkAlone(game);
  await look('06-globe', ALL);

  // from a grown-up only somebody rare can wander off
  const who: SpeciesId = 'hugworn';
  const price = BALANCE.light.cost[known(who).rarity];
  await comesAlong(game, who);
  const hello = part(game, 'say-hello');
  await expect(hello).toHaveAttribute('aria-label', new RegExp(`${price}`));
  await expect(hello).toBeEnabled();
  await look('07-somebody', ALL);
  const light = async () => (await playerOf(game)).light.current;
  const before = await light();
  const first = await meet(game, {
    guess: 'wrong',
    charms: ['prickly', 'plain'],
    look: async (phase) => {
      if (phase === 'meet') expect(await light()).toBe(before - price);
      if (phase === 'answer') expect(await englishOn(game)).toEqual([]);
      else await look(`08-${phase}`, phase === 'walk' ? ALL : []);
    },
  });
  expect(first).toMatchObject({ who, slipped: true, effects: ['prickly', 'plain', 'plain'] });
  await everythingIsTold(memory, first.news);
  await afterAllNotes(game);
  const waits = part(game, 'trail');
  await expect(waits, 'nobody has seen it without its Mist yet').toHaveText(/^Te espera \d+\sm más adelante$/);
  await look('09-it-waits', ALL);

  await game.do((g, metres) => g.walk(metres, 45), BALANCE.spawn.trailM + 5);
  await expect(waits).toHaveCount(0);
  await expect(game.text('¡Ahí está!')).toBeVisible();
  await expect(hello).toBeEnabled();
  await afterAllNotes(game);
  await look('10-there-it-is', ALL);
  await expect(hello).toHaveAttribute('aria-label', /^\D+$/);
  const again = await light();
  const second = await meet(game, {
    look: async (phase) => {
      if (phase === 'meet') expect(await light(), 'whoever comes back is greeted for nothing').toBe(again);
      if (phase === 'answer') expect(await englishOn(game)).toEqual([]);
      else await look(`11-${phase}`, phase === 'card' ? ALL : []);
    },
  });
  expect(second, 'what was cleared stays cleared').toMatchObject({ who, slipped: false, effects: ['soft'] });
  await everythingIsTold(memory, second.news);
  await noCountdown(game);
  await afterAllNotes(game);
  await look('12-globe-again');
  await toTheFire(game);
  await tellTheDay(game, { talks: true, look: (card) => look(`13-campfire-${card}`, ALL) });
  await look('14-asleep', ALL);
  await memory.reopen();
  await lookBack(game, memory, { friends: 2 });
});

/** An invented place in the middle of an ocean. */
const SOMEWHERE: PlacedGlobe = {
  center: { lat: 44.59207, lng: -38.17561 },
  radiusM: 400,
  salt: Buffer.from('nobody knows it!').toString('base64url'),
};
const letter = (change: Partial<Letter>): Letter => ({ to: `POST ${urls.api}/v1/x`, headers: {}, body: '', ...change });
/** Every way out that somebody could take by mistake. */
const SMUGGLED: Array<[how: string, Partial<Letter>]> = [
  ['a number in an address', { to: `GET ${urls.api}/healthz?n=44.592` }],
  ['the other number, rounded and without its sign', { body: '{"n":38.176}' }],
  ['a place on the other side of the globe', { body: '{"n":44.5956}' }],
  ['degrees without their point', { body: '{"n":44592070}' }],
  ['one of the names in an address', { to: `GET ${urls.api}/healthz?lat=1` }],
  ['one of the names, deep in a body', { body: JSON.stringify({ all: [{ home: { homeLng: 1 } }] }) }],
  ['an axis', { body: '{"n":{"x":1}}' }],
  ['a header', { headers: { 'x-heading': '1' } }],
  ['a header that carries a body', { headers: { proof: Buffer.from('{"hash":1,"center":2}').toString('base64') } }],
  ['a text inside of a text', { body: JSON.stringify({ note: JSON.stringify({ pos: 1 }) }) }],
  ['an address inside of an address', { to: `GET ${urls.api}/?to=${encodeURIComponent('{"y":1}')}` }],
  ['the salt', { body: JSON.stringify({ n: SOMEWHERE.salt }) }],
  ['the code for another phone', { body: JSON.stringify({ n: encodeShare(SOMEWHERE) }) }],
  ['the square of the map', { body: JSON.stringify({ n: packsFor(SOMEWHERE)[0] }) }],
  ['the square of the map in another address', { to: `GET ${urls.api}/v1/news/${packsFor(SOMEWHERE)[0]}` }],
  ['the name of a street', { body: '{"n":"Meet me in Honey Lane"}' }],
  ['a direction under an innocent name', { body: '{"n":143.27}' }],
  ['a way inside of the globe', { body: '{"n":[12.74113,3]}' }],
  ['a word on the live line', { to: `LINE ${urls.api}/v1/ws`, body: '{"t":"hello","salt":1}' }],
  ['a line in the log of the phone', { to: 'LOG', body: 'placed at 44.59207' }],
  ['a body that nobody can read', { headers: { 'content-length': '12' } }],
];
/** What a phone sends all the time. */
const HARMLESS: Array<Partial<Letter>> = [
  { to: `GET ${urls.api}/v1/atlas/${packsFor(SOMEWHERE)[0]}` },
  {
    headers: { 'x-game-timestamp': '1767110444592', 'x-game-nonce': '44592070445920704459207044592070' },
    body: JSON.stringify({
      rev: 44,
      commands: [
        { id: 'c1', at: 1767110444592, tz: 60, cmd: { type: 'walk', meters: 143.3, ms: 44592, mode: 'gps', ring: 1 } },
        { id: 'c2', at: 1767110445920, tz: 60, cmd: { type: 'purify.seal', quality: 0.7411309 } },
      ],
      seen: '2026-12-30T16:00:44.592Z',
    }),
  },
];

test('whoever reads the letters of a phone finds a place in every hiding place', () => {
  const here = { globe: SOMEWHERE, numbers: [143.27, 12.741133], words: ['Honey Lane'] };
  for (const [how, change] of SMUGGLED) expect(placesIn([letter(change)], here), how).toHaveLength(1);
  expect(placesIn(HARMLESS.map(letter), here)).toEqual([]);
});

/**
 * Everything that a phone tells the server about a walk, and why none of it is a place (docs/adr/003). A new line here is a decision about the
 * privacy of families: read that page before you write one.
 */
const MAY_LEAVE = [
  // yes or no: may this phone show the live map?
  'safety.update patch.modes.gps patch.modes.steps patch.modes.stroll',
  // seen, chosen or answered on this phone
  ...['flag tip:map', 'flag tip:weather', 'flag ui:mode'],
  // one number from 0 to 63: which colours the globe has
  'globe.place flavour',
  ...['outing.start together', 'outing.end', 'tick activeMs'],
  // how far and how fast, never where. ring = the inner, the middle or the outer part of the globe
  'walk meters mode ms ring',
  // whoever has come along on the way, or two numbers that mean a place only together with the salt of this globe
  ...['purify.start from.id from.kind mode', 'purify.start from.kind from.ring from.slot from.window mode'],
  ...['purify.feeling guess', 'purify.round charm score', 'purify.seal duet quality', 'purify.leave', 'talk speciesId'],
];

/**
 * The pretend phone lives half a degree north of the equator, and half of all scores look like that. Far out in another ocean both numbers are its
 * own: a letter that carries one of them knows where this phone is.
 */
async function farAway(game: Game): Promise<void> {
  await game.do(async (g) => {
    // without a map nobody listens to the satellites yet, so these are no metres of anybody
    await g.move('gps');
    await g.walk(4_908_321, 0, { speed: 100_000 });
    await g.walk(1_401_234, 270, { speed: 100_000 });
  });
}

/** What stands on the signs of the streets around here. It comes with the map, and none of it ever goes back. */
function readSigns({ page }: Game): () => Promise<string[]> {
  const squares: Array<Promise<AtlasPack>> = [];
  page.on('response', (answer) => {
    if (answer.url().includes('/v1/atlas/') && answer.ok()) squares.push(answer.json());
  });
  return async () => [
    ...new Set((await Promise.all(squares)).flatMap(({ names = [] }) => names.map(({ t: sign }) => sign))),
  ];
}

/** The way to whoever waits at a place of this globe. The others have come along and stand beside the family, wherever it is. */
const wayToAPlace = (game: Game): Promise<{ metres: number; heading: number } | undefined> =>
  game.do((g) => {
    const { near, pos } = g.stores.world.getState();
    return near
      .filter(({ from, hidden }) => from.kind === 'wild' && !hidden)
      .map(({ pos: { x, y } }) => ({
        metres: Math.hypot(x - pos.x, y - pos.y),
        heading: (Math.atan2(x - pos.x, y - pos.y) * 180) / Math.PI,
      }))
      .sort((a, b) => a.metres - b.metres)[0];
  });

test('a family with an account: no place, no street and no direction ever leaves the phone', async ({ game }) => {
  test.slow();
  const letters = readLetters(game);
  const signs = readSigns(game);
  const memory = await remember(game);
  await game.open();
  await farAway(game);
  await signUp(game);
  await game.do(async (g) => {
    await g.place(400);
    // what a grown-up allows in the room behind the teacup (safety.spec.ts)
    g.run({ type: 'safety.update', patch: { modes: { steps: true, stroll: true, gps: true } } }, { parent: true });
  });
  const globe = await game.do((g) => g.stores.device.getState().globe!);
  const placed = (await letters()).length;

  /** Where somebody is inside of the globe, who stands around, and where they look. */
  const inside: number[] = [];
  const lookAround = async () => {
    inside.push(
      ...(await game.do((g) => {
        const { pos, headingDeg, near, wells, map } = g.stores.world.getState();
        const places = [pos, ...near.map((one) => one.pos), ...wells.map((one) => one.pos), ...map!.quiet];
        return [headingDeg, ...places.flatMap(({ x, y }) => [x, y])];
      })),
    );
  };
  /** An account lives in the real time, so the pretend phone takes quick steps, and hears from the server what time it is. */
  const go = async (metres: number, heading: number) => {
    await game.do(
      async (g, [way, to]) => {
        await g.walk(way, to, { speed: 2.5 });
        await g.stores.game.getState().syncNow();
      },
      [metres, heading] as const,
    );
    await lookAround();
  };

  await game.do((g) => g.nav.reset('globe'));
  await twoThumbs(game);
  await part(game, 'ways').click();
  await part(game, 'way-gps').click();
  await game.at('globe');
  await expect.poll(async () => (await game.state()).world).toMatchObject({ mode: 'gps', sensors: 'ok' });
  await go(70, 143.27);
  await walkToSomebody(game);

  // in the middle of the meeting they come into a tunnel, and walk on without a network
  const { who, news } = await meet(game, {
    look: async (phase) => {
      if (phase === 'soothe') await game.do((g) => g.offline(true));
    },
  });
  await go(100, 251.63);
  expect((await game.state()).sync).toBe('offline');
  await game.do(async (g) => {
    g.offline(false);
    await g.stores.game.getState().syncNow();
  });
  await everythingIsTold(memory, news);

  // somebody who waits at a place of this globe: the only one for whom two numbers and the part of the globe leave the phone
  for (let next = await wayToAPlace(game); next && next.metres > 5; next = await wayToAPlace(game))
    await go(next.metres, next.heading);
  // a note that is cut off comes again: here nobody is in a hurry
  await afterAllNotes(game);
  await sayHello(game);
  await part(game, 'encounter-later').click();
  await part(game, 'dialog-yes').click();
  await game.at('globe');

  // the only moment in which a walk writes down a place: a grown-up says that it is not safe
  await game.do((g) => g.grownUp('yes'));
  await part(game, 'ways').click();
  await part(game, 'not-safe').click();
  await part(game, 'nobody-waits-here').click();
  await expect(part(game, 'not-here-done')).toBeVisible();
  await lookAround();
  await game.do((g) => g.nav.reset('globe'));

  await noCountdown(game);
  await afterAllNotes(game);
  await toTheFire(game);
  await tellTheDay(game);
  await memory.reopen();
  await game.do((g) => g.stores.game.getState().syncNow());
  const { sync, player } = await game.state();
  expect(sync).toBe('synced');
  const { state } = await game.do((g) => g.services.net.call('GET /v1/player'));
  expect(state.stats.meters).toBe(player.stats.meters);
  expect(state.album[who]).toMatchObject({ purified: 1 });
  expect(Object.values(state.creatures).map(({ speciesId }) => speciesId)).toContain(who);
  await lookBack(game, memory, { friends: 1 });

  const all = await letters();
  const here = { globe, numbers: inside, words: await signs() };
  expect(here.words.length, 'this town has names for its streets').toBeGreaterThan(10);
  expect(placesIn(all, here)).toEqual([]);
  expect(commandsIn(all).filter((one) => !MAY_LEAVE.includes(one))).toEqual([]);
  expect(commandsIn(all), 'the walk has said what it may say').toEqual(
    expect.arrayContaining([
      'walk meters mode ms ring',
      'purify.start from.kind from.ring from.slot from.window mode',
      'purify.seal duet quality',
    ]),
  );
  for (const { diary } of await memory.lives())
    expect([...diary.shared, ...diary.saved, ...diary.opened], 'nothing went to another app').toEqual([]);

  // the map is asked for when the globe is placed: with the number of a whole region, without a name, and never on a walk
  const squares = all.filter(squareOf);
  expect(squares.map(squareOf).sort()).toEqual(packsFor(globe).sort());
  expect(all.slice(placed).filter(squareOf)).toEqual([]);
  for (const { headers, body } of squares) {
    expect(body).toBe('');
    expect(Object.keys(headers).filter((name) => /^(authorization|cookie|x-game-(?!client$))/.test(name))).toEqual([]);
  }

  // all of this is worth something only because a letter that does tell a place is found
  await game.do(
    (g, address) => fetch(`${address}/?n=${g.stores.device.getState().globe!.center.lat.toFixed(3)}`),
    urls.app,
  );
  expect(placesIn((await letters()).slice(all.length), here)).toHaveLength(1);
});
