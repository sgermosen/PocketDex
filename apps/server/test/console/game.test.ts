/** The running game in the hands of the team: every mistake is refused in the words of the page, and every change is written down once. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ContentProblem } from '@game/content';
import { checkLive, rawContent } from '@game/content';
import type { ApiRoutes, AssetManifest, EventDef, LiveConfig, OfferDef, SignedManifest } from '@game/core';
import { BALANCE, DAY, DEFAULT_LIVE, HOUR, MINUTE } from '@game/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { utcDay } from '../../src/lib/clock.ts';
import type { Answer } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { colleague } from '../support/staff.ts';
import { whileChanging } from '../support/waiting.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { log, office, statuses } from './support.ts';

type LiveResponse = ApiRoutes['GET /v1/live']['reply'];

let world: World;
let editor: Colleague;
let boss: Colleague;
beforeAll(async () => {
  world = await startWorld();
  editor = await colleague(world, 'editor');
  boss = await colleague(world, 'owner');
});
afterAll(() => world?.close());

const get = (who = editor): Promise<LiveConfig> => who.phone.ok('GET /admin/api/live');
const put = (body: unknown, who = editor): Promise<Answer<LiveConfig>> =>
  who.phone.send('PUT', '/admin/api/live', body);
const publish = async (patch: Partial<LiveConfig>): Promise<Answer<LiveConfig>> => put({ ...(await get()), ...patch });
const versions = () =>
  world.db.query<{ version: number; saved_by: string }>('SELECT version, saved_by FROM live_config ORDER BY version');
/** How often the log says that somebody has published something. */
const published = async (): Promise<number> =>
  (await world.db.query("SELECT 1 FROM audit WHERE action = 'live.publish'")).length;

describe('the live settings', () => {
  // every test begins with the shipped game, whatever the one before has left
  beforeEach(async () => {
    expect((await put({ ...DEFAULT_LIVE, version: (await get()).version })).status).toBe(200);
  });

  it('can always be sent back as they are, and each time that is one version more and one line in the log', async () => {
    for (const patch of [
      {},
      { multipliers: { ...DEFAULT_LIVE.multipliers, xp: 2 }, disabledEvents: ['color-day'] },
      {},
    ]) {
      const [before, lines] = [await get(), await published()];
      const answer = await put({ ...before, ...patch });
      expect(answer).toMatchObject({ status: 200, body: { ...before, ...patch, version: before.version + 1 } });
      expect(await get()).toEqual(answer.body);
      expect((await versions()).at(-1)).toEqual({ version: answer.body.version, saved_by: editor.id });
      expect(await published()).toBe(lines + 1);
      const [line] = await log(world, boss);
      expect(line).toEqual({
        id: expect.any(String),
        at: world.clock.now(),
        actor: editor.email,
        action: 'live.publish',
        target: 'live',
        detail: { version: answer.body.version },
      });
    }
  });

  it('can be sent back as well when they were saved before a field was there', () =>
    office(async (old) => {
      const { multipliers, announcements, flags, ...rest } = DEFAULT_LIVE;
      const saved = { ...rest, version: 4, multipliers: { xp: 2 }, disabledEvents: ['color-day'] };
      await old.db.query('INSERT INTO live_config (version, config, saved_at, saved_by) VALUES (4, $1, 0, $2)', [
        JSON.stringify(saved),
        'somebody',
      ]);
      // like a server that is started with a newer version of the program
      await old.services.live.close();
      await old.services.live.start();
      const { phone } = await colleague(old, 'editor');
      const live = await phone.ok('GET /admin/api/live');
      expect(live).toEqual({ ...saved, multipliers: { ...multipliers, xp: 2 }, announcements, flags });
      expect(await phone.ok('PUT /admin/api/live', { body: live })).toEqual({ ...live, version: 5 });
    }));

  it('take every shipped festival and every shipped offer as a change, letter by letter', async () => {
    const { events, offers } = rawContent;
    const { status, body } = await publish({ events: [...events], offers: [...offers] });
    expect({ status, events: body.events, offers: body.offers }).toEqual({ status: 200, events, offers });
  });

  it('are public, so they say nothing about who has changed them', async () => {
    const { version } = (await publish({ flags: { trades: false } })).body;
    const text = (await world.app.inject('/v1/live')).body;
    expect((JSON.parse(text) as LiveResponse).live).toMatchObject({ version, flags: { trades: false } });
    for (const secret of [editor.id, editor.email]) expect(text).not.toContain(secret);
  });

  /** A small festival that lacks nothing. */
  const feast: EventDef = {
    id: 'little-feast',
    name: 'Little Feast',
    tagline: 'Everybody brings a spoon',
    description: 'The longest table of the year.',
    window: { from: '2027-03-10', to: '2027-03-12' },
    theme: { icon: 'none' },
    species: [],
    spawnShare: 0,
    quests: [],
    bonus: { light: 1.5 },
  };

  it('bring a festival that begins today into the game of everybody, and end it again', async () => {
    const today = utcDay(world.clock.now());
    expect((await publish({ events: [{ ...feast, window: { from: today, to: today } }] })).status).toBe(200);
    const { live } = (await world.app.inject('/v1/live')).json<LiveResponse>();
    expect(live.events).toMatchObject([{ id: 'little-feast', window: { from: today, to: today } }]);
    expect(world.services.live.content.eventById.get('little-feast')?.name).toBe('Little Feast');
    expect((await publish({ disabledEvents: ['little-feast'] })).status).toBe(200);
    expect(world.services.live.content.eventById.has('little-feast')).toBe(false);
  });

  it('switch every shipped festival off, and on again', async () => {
    const all = rawContent.events.map((e) => e.id);
    expect(all.length).toBeGreaterThanOrEqual(12);
    const isOn = (id: string): boolean => world.services.live.content.eventById.has(id);
    for (const id of all) {
      expect((await publish({ disabledEvents: [id] })).status, id).toBe(200);
      expect(all.filter((other) => !isOn(other))).toEqual([id]);
    }
    expect((await publish({ disabledEvents: [] })).status).toBe(200);
    expect(all.filter((id) => !isOn(id))).toEqual([]);
  });

  describe('are refused in the words of the page, and nothing is different afterwards:', () => {
    const [festival] = rawContent.events as [EventDef, ...EventDef[]];
    const forButtons = rawContent.offers.find((o) => o.price.currency === 'buttons')!;
    const forMoney = rawContent.offers.find((o) => o.price.currency === 'real')!;
    const meadow = rawContent.realms[0]!;
    const news = (title: string, body: string): Partial<LiveConfig> => ({
      announcements: [{ id: 'news', title, body, from: 0, to: Date.UTC(2027, 3, 1) }],
    });
    const offer = (from: OfferDef, patch: Partial<OfferDef>): Partial<LiveConfig> => ({
      offers: [{ ...from, ...patch }],
    });
    const pressure = 'of forbidden words: it puts pressure on people';
    const { items, amount } = BALANCE.support;
    const tooMuch = `more than one person may give alone: at most ${items} items and looks, and ${amount} each of buttons, thread, Light and experience`;
    /** Three hundred buttons for a hundred metres. */
    const generous = (name: string, id: string): EventDef => ({
      ...feast,
      id,
      name,
      quests: [
        {
          id: `${id}-1`,
          tier: 'event',
          eventId: id,
          title: 'A small walk',
          text: 'Go for a walk.',
          objective: { kind: 'walk', meters: 100 },
          rewards: [{ type: 'buttons', amount: 300 }],
        },
      ],
    });

    it.each<[what: string, patch: Partial<LiveConfig>, says: string]>([
      [
        'nine times the experience',
        { multipliers: { ...DEFAULT_LIVE.multipliers, xp: 9 } },
        'multiplier "Experience": must be between 0.25 and 4',
      ],
      [
        'a festival without days',
        { events: [{ ...feast, window: { start: '', end: '' } }] },
        'festival little-feast: needs a first and a last day',
      ],
      [
        'a festival that ends before it starts',
        { events: [{ ...feast, window: { from: '2027-03-12', to: '2027-03-10' } }] },
        'festival little-feast: ends before it starts',
      ],
      [
        'fifty times the Light',
        { events: [{ ...feast, bonus: { light: 50 } }] },
        'festival little-feast: has a bonus for light outside 0.5 to 3',
      ],
      [
        'a share of the wild creatures for nobody',
        { events: [{ ...feast, spawnShare: 0.3 }] },
        'festival little-feast: has no creatures that may appear, so its share of wild creatures must be 0',
      ],
      [
        'a shipped festival whose creatures all rest',
        { disabledSpecies: festival.species },
        `festival ${festival.id}: has no creatures that may appear, so its share of wild creatures must be 0`,
      ],
      [
        'a globe on which everybody rests',
        { disabledSpecies: rawContent.species.filter((s) => s.realm === meadow.id).map((s) => s.id) },
        `globe ${meadow.name}: has no creature left that may appear`,
      ],
      [
        'news without an end',
        news('Hello!', 'x'.repeat(221)),
        'announcement "Hello!" text: has 221 characters, at most 220 are allowed',
      ],
      [
        'a headline for a whole page',
        news('H'.repeat(41), 'New.'),
        `announcement "${'H'.repeat(41)}" title: has 41 characters, at most 40 are allowed`,
      ],
      [
        'pressure',
        news('Hello!', 'Hurry up!'),
        `announcement "Hello!" text: uses "Hurry up", which is on the list ${pressure}`,
      ],
      [
        'pressure in the other language',
        news('Hola', '¡Date prisa!'),
        `announcement "Hola" text: uses "Date prisa", which is on the Spanish list ${pressure}`,
      ],
      [
        'pressure that nobody sees',
        news('Hello!', 'Hu\u200brry\u00ad up!'),
        `announcement "Hello!" text: uses "Hurry up", which is on the list ${pressure}`,
      ],
      [
        'the way to a stranger',
        news('Hello!', 'Look at evil\u200b.example'),
        'announcement "Hello!" text: contains "evil.example": addresses and telephone numbers do not belong here, because nobody sees whose they are',
      ],
      [
        'the Keeper Pass for a few buttons',
        offer(forButtons, { grants: [{ type: 'pass', days: 30 }] }),
        `offer ${forButtons.id}: gives the Keeper Pass for buttons: for something that large, two people of the team have to agree`,
      ],
      [
        'a ball of thread that nobody has to stop buying',
        offer(forButtons, { grants: [{ type: 'thread', amount: 5 }], lifetimeCap: undefined }),
        `offer ${forButtons.id}: can be bought so often that it gives on one day ${tooMuch}`,
      ],
      [
        'two festivals on one day, each with a small present',
        { events: [generous('Kite Day', 'kite-day'), generous('Cake Day', 'cake-day')] },
        `festival cake-day: gives together with "Kite Day" on the same day ${tooMuch}`,
      ],
      [
        'another price than in the stores',
        offer(forMoney, { price: { currency: 'real', cents: 1 } }),
        `offer ${forMoney.id}: has another price than in the stores`,
      ],
      [
        'a price of nothing',
        offer(forButtons, { price: { currency: 'buttons', amount: 0 } }),
        `offer ${forButtons.id}: needs a price that is a whole number above 0`,
      ],
      ['the same thing twice', { offers: [forButtons, forButtons] }, `offer ${forButtons.id}: exists twice`],
    ])('%s', async (_, patch, says) => {
      const before = [await get(), await versions(), await published()];
      const wrong = { ...(await get()), ...patch };
      const answer: Answer<unknown> = await put(wrong);
      expect(answer).toMatchObject({ status: 400, error: 'invalid' });
      const { problems } = answer.body as { problems: ContentProblem[] };
      expect(problems.filter((p) => p.level === 'error').map((p) => `${p.where}: ${p.message}`)).toContain(says);
      expect([await get(), await versions(), await published()]).toEqual(before);
      expect(world.services.live.config).toEqual(before[0]);
      // what the page says about the text as it arrives
      const { errors, warnings } = checkLive(readBack(wrong), rawContent, world.clock.now());
      expect(problems).toEqual([...errors, ...warnings]);
    });
    /** The server takes out what nobody sees before it looks at a text. */
    const readBack = (live: LiveConfig): LiveConfig =>
      JSON.parse(JSON.stringify(live).replace(/[\u200b\u00ad]/g, '')) as LiveConfig;

    it.each<[what: string, patch: object, at: string]>([
      ['a field that only a newer console knows', { apps: { android: 3 } }, 'apps'],
      ['a new field deep inside', { events: [{ ...feast, colour: 'red' }] }, 'colour'],
      ['a switch that is neither on nor off', { flags: { trades: 'maybe' } }, 'flags.trades'],
      ['a number that is a word', { multipliers: { ...DEFAULT_LIVE.multipliers, xp: '2' } }, 'multipliers.xp'],
      ['a version that is none', { version: 'newest' }, 'version'],
      ['offers that are no list', { offers: { a: forButtons } }, 'offers'],
    ])('%s', async (_, patch, at) => {
      const before = [await get(), await versions(), await published()];
      const answer: Answer<unknown> = await put({ ...(await get()), ...patch });
      expect(answer).toMatchObject({ status: 400, error: 'invalid', body: { message: expect.stringContaining(at) } });
      expect([await get(), await versions(), await published()]).toEqual(before);
    });

    it('nothing at all, and something that is not even a list of fields', async () => {
      for (const body of [undefined, null, [], 'live', 7, {}])
        expect(await put(body), JSON.stringify(body)).toMatchObject({ status: 400, error: 'invalid' });
    });

    it('a version that is not the newest one', async () => {
      const live = await get();
      for (const version of [live.version - 1, live.version + 1, 0, 2_147_483_646])
        expect(await put({ ...live, version }), `${version}`).toMatchObject({ status: 409, error: 'conflict' });
      expect(await get()).toEqual(live);
    });
  });

  it('are changed by one of two editors who press the button in the same moment', async () => {
    const other = await colleague(world, 'owner');
    const [live, rows, lines] = [await get(), await versions(), await published()];
    const answers: Answer<LiveConfig>[] = [];
    const press = (who: Colleague, xp: number) =>
      put({ ...live, multipliers: { ...live.multipliers, xp } }, who).then((answer) => answers.push(answer));
    // both have read the newest version already, and stand in front of the table that somebody else holds
    await whileChanging(
      world.db,
      ['LOCK TABLE live_config IN SHARE MODE', []],
      () => Promise.all([press(editor, 2), press(other, 1.5)]),
      2,
    );
    expect(statuses(answers)).toEqual([200, 409]);
    expect(answers.find((a) => a.status === 409)?.error).toBe('conflict');
    const winner = answers.find((a) => a.status === 200)!.body;
    expect(winner.version).toBe(live.version + 1);
    expect(await get()).toEqual(winner);
    expect(world.services.live.config).toEqual(winner);
    expect(await versions()).toHaveLength(rows.length + 1);
    expect(await published()).toBe(lines + 1);
  });

  it('stay as they are when the line in the log cannot be written', async () => {
    const live = await get();
    const { write } = world.services.audit;
    world.services.audit.write = () => Promise.reject(new Error('the log is full'));
    const answer = await put(live).finally(() => {
      world.services.audit.write = write;
    });
    expect(answer.status).toBe(500);
    expect(world.services.live.config).toEqual(live);
    expect((await versions()).at(-1)!.version).toBe(live.version);
    expect((await put(live)).status).toBe(200);
  });

  it('are changed thirty times an hour at most, and one desk does not stop another', () =>
    office(
      async (strict) => {
        const [ada, ben] = [await colleague(strict, 'editor'), await colleague(strict, 'editor')];
        const ask = ({ phone }: Colleague) => phone.send('PUT', '/admin/api/live', {});
        for (let i = 0; i < 30; i++) expect((await ask(ada)).status, `${i}`).toBe(400);
        expect(await ask(ada)).toMatchObject({ status: 429, error: 'slowDown' });
        expect((await ask(ben)).status).toBe(400);
        // looking is still possible
        expect((await ada.phone.call('GET /admin/api/live')).status).toBe(200);
        strict.clock.advance(HOUR);
        expect((await ask(ada)).status).toBe(400);
      },
      { RATE_LIMIT_SCALE: '1' },
    ));
});

describe('the list of downloads', () => {
  it('is the one that the phones get', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'game-console-'));
    const write = (version: string): void => {
      const manifest: AssetManifest = {
        version,
        createdAt: 1,
        packs: [{ id: 'core', bytes: 7, files: [{ path: 'a.glb', sha256: 'a'.repeat(64), bytes: 7 }] }],
      };
      const signed: SignedManifest = { payload: JSON.stringify(manifest), signature: 'c2lnbmVk', keyId: 'test' };
      writeFileSync(join(folder, 'manifest.json'), JSON.stringify(signed));
    };
    write('first');
    try {
      await office(
        async ({ app, clock, ...rest }) => {
          const { phone } = await colleague({ app, clock, ...rest }, 'viewer');
          const inConsole = () => phone.ok('GET /admin/api/assets');
          const onPhones = async (): Promise<AssetManifest> =>
            JSON.parse((await app.inject('/v1/assets/manifest')).json<SignedManifest>().payload);
          expect(await inConsole()).toMatchObject({ version: 'first', packs: [{ id: 'core', bytes: 7 }] });
          expect(await inConsole()).toEqual(await onPhones());
          // a new build
          write('second version');
          clock.advance(MINUTE);
          expect(await inConsole()).toMatchObject({ version: 'second version' });
          expect(await inConsole()).toEqual(await onPhones());
        },
        { ASSETS_DIR: folder },
      );
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it('is empty before the first build', async () => {
    expect(await editor.phone.ok('GET /admin/api/assets')).toEqual({ version: 'none', createdAt: 0, packs: [] });
  });
});

it('leaves nothing in the lines of the server that somebody has typed, and no fault', async () => {
  world.clock.advance(DAY);
  await world.settled();
  const lines = world.log.join('\n');
  expect(lines).not.toMatch(/Little Feast|Everybody brings|Hurry|Date prisa|evil|example\.com/);
  // the one that a test has caused on purpose
  expect(world.log.filter((line) => line.includes('unexpected error'))).toHaveLength(1);
});
