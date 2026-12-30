/**
 * Two more afternoons, both of grown-ups. How a walk is played with fingers stands in support/whole-walk.ts, and how letters are read in support/leaks.ts.
 */
import type { AtlasPack } from '@game/core';
import type { PlacedGlobe } from '@game/globe';
import { encodeShare, packsFor } from '@game/globe';
import { signUp } from './support/family.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import type { Letter } from './support/leaks.ts';
import { commandsIn, placesIn, readLetters, squareOf } from './support/leaks.ts';
import { urls } from './support/ports.mjs';
import {
  everythingIsTold,
  lookBack,
  meet,
  noCountdown,
  part,
  playerOf,
  remember,
  sayHello,
  tellTheDay,
  toTheFire,
  twoThumbs,
  walkToSomebody,
} from './support/whole-walk.ts';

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
        const { pos, headingDeg, near, wells } = g.stores.world.getState();
        return [headingDeg, ...[{ pos }, ...near, ...wells].flatMap(({ pos: { x, y } }) => [x, y])];
      })),
    );
  };
  /** A quick step: an account lives in the real time, and this way the pretend phone does not run far ahead of it. */
  const go = async (metres: number, heading: number) => {
    await game.do((g, [way, to]) => g.walk(way, to, { speed: 2.5 }), [metres, heading] as const);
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
  const first = await meet(game, {
    talks: true,
    look: async (phase) => {
      if (phase === 'soothe') await game.do((g) => g.offline(true));
    },
  });
  await go(100, 251.63);
  expect((await game.state()).sync).not.toBe('synced');
  await game.do((g) => g.offline(false));
  await everythingIsTold(memory, first.news);
  await expect.poll(async () => (await game.state()).sync, { timeout: 40_000 }).toBe('synced');
  await lookAround();
  console.log(JSON.stringify((await game.state()).world.near), first);
  await lookBack(game, memory, { friends: 1 });
  const all = await letters();
  const here = { globe, numbers: inside, words: await signs() };
  console.log(here.words.length, inside.length, all.length, placed, commandsIn(all));
  console.log([...new Set(all.map(({ to }) => to))].join('\n'));
  expect(placesIn(all, here)).toEqual([]);
  expect(commandsIn(all).filter((one) => !MAY_LEAVE.includes(one))).toEqual([]);
  void [noCountdown, playerOf, sayHello, tellTheDay, toTheFire, squareOf];
});
