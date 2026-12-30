import { content } from '@game/content';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ourWords } from '../../src/http/our-words.ts';
import { findPlace } from '../../src/http/privacy.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

describe('findPlace', () => {
  it.each([
    [{ lat: 52.52 }, 'lat'],
    [{ a: { b: [{ c: 1 }, { homeLatitude: 1 }] } }, 'a.b[1].homeLatitude'],
    [{ meta: { geo_hash: 'u33db' } }, 'meta.geo_hash'],
    [{ LNG: 1 }, 'LNG'],
    [{ 'user-position': 1 }, 'user-position'],
    [{ homestreetaddress: 1, lastlatitude: 2 }, 'lastlatitude'],
    [{ shippingAddress: 'x' }, 'shippingAddress'],
    [{ note: 'we are at 52.52000, 13.40495' }, 'note'],
    [{ link: 'geo:52.5,13.4' }, 'link'],
    [{ p: [52.52001, 13.40495] }, 'p'],
    [[[{ x: { coords: {} } }]], '[0][0].x.coords'],
  ])('finds the place in %j', (value, path) => {
    expect(findPlace(value)).toBe(path);
  });

  it.each([
    [{ meters: 400, ms: 300_000, ring: 1, timing: 0.123456 }],
    [{ email: 'lat@example.com', latest: 1, platform: 'ios', relation: 2, translation: 'x', capacity: 3 }],
    [{ quality: 0.98765, scores: [0.12345, 0.98765] }],
    [{ version: '1.2.3', text: 'level 3.5, 4.5 stars' }],
    [null],
    ['hello'],
  ])('lets %j pass', (value) => {
    expect(findPlace(value)).toBeNull();
  });

  it('gives up on nesting that nobody needs', () => {
    let deep: unknown = 1;
    for (let i = 0; i < 60; i++) deep = [deep];
    expect(() => findPlace(deep)).toThrow(/nested/);
  });

  it.each([['a\0b'], ['\ud83d'], [{ note: ['b\ude00'] }], [{ day: { 'a\0b': 1 } }], [{ '\ud83d!': 1 }]])(
    'refuses %j, a text that no database can keep',
    (value) => {
      expect(() => findPlace(value)).toThrow(/cannot be kept/);
    },
  );

  it('lets every whole sign pass', () => {
    expect(findPlace({ 'Fuchs 🦊': 'ñ\n\t👩‍👧 \ufffd \u202e' })).toBeNull();
  });

  it('knows the names of our own content', () => {
    const known = ourWords(() => content);
    for (const id of [...content.speciesById.keys(), ...content.itemById.keys(), ...content.allOffersById.keys()]) {
      expect(findPlace({ album: { [id]: 1 }, flags: { [`bought:${id}`]: 1 } }, known)).toBeNull();
    }
    expect(findPlace({ 'street-of-nowhere': 1 }, known)).toBe('street-of-nowhere');
  });

  it('is not afraid of the ids that chance has given to the creatures of a save', () => {
    const known = ourWords(() => content);
    // all of them have really come out of newUid()
    for (const id of ['242-qo8lng', '386-17a9lon', '142-4plz87', 'geo-1x2y3z']) {
      expect(findPlace({ state: { creatures: { [id]: { uid: id, level: 3 } } } }, known)).toBeNull();
      expect(findPlace({ state: { [id]: 1 } }, known)).toBe(`state.${id}`);
      expect(findPlace({ state: { creatures: { [id]: { lat: 52.52 } } } }, known)).toBe(`state.creatures.${id}.lat`);
    }
    for (const key of ['lat', 'homeLat', 'lat-', '52.52-lat', 'Geo-1'])
      expect(findPlace({ state: { creatures: { [key]: {} } } }, known), key).toBe(`state.creatures.${key}`);
  });
});

describe('every route', () => {
  let world: World;
  beforeAll(async () => {
    world = await startWorld();
  });
  afterAll(() => world?.close());

  it('refuses positions in body and query, whoever sends them', async () => {
    const parent = await world.parent();
    const answers = await Promise.all([
      world
        .phone()
        .send('POST', '/v1/auth/login', { email: 'a@example.com', password: 'x', deviceId: 'x', lat: 1.5, lng: 2.5 }),
      parent.send('POST', '/v1/player/sync', {
        rev: 1,
        commands: [{ id: 'cmd-00001', at: 1, tz: 0, cmd: { type: 'walk', coords: [1.23456, 2.34567] } }],
      }),
      parent.send('PATCH', '/v1/family', { name: 'Home', address: 'Main Street 1' }),
      parent.send('GET', '/v1/family/report?lat=52.52&days=3'),
      parent.send('GET', '/v1/me?where=52.52000,13.40495'),
      world.phone().send('POST', '/v1/store/google/notifications', { nested: { deeply: { longitude: 1 } } }),
    ]);
    for (const answer of answers) expect(answer).toMatchObject({ status: 400, error: 'privacy' });
  });

  it('refuses a text that no database can keep, and calls it no mistake of ours', async () => {
    const parent = await world.parent();
    const before = world.log.length;
    const cmd = { type: 'sys.\0' };
    const save = { schema: 1, guest: true, id: 'guest', day: { uses: { 'half \ud83d': 1 } } };
    const answers = await Promise.all([
      parent.send('POST', '/v1/player/sync', { rev: 1, commands: [{ id: 'cmd-00001', at: 1, tz: 0, cmd }] }),
      parent.send('POST', '/v1/player/import', { state: save }, { needsProof: true }),
      parent.send('GET', '/v1/family/report?note=%00'),
    ]);
    for (const answer of answers) expect(answer).toMatchObject({ status: 400, error: 'invalid' });
    expect(world.log.slice(before).filter((line) => line.includes('"level":50'))).toEqual([]);
  });

  it('never writes a place, a token or a body into the log', async () => {
    const parent = await world.parent();
    await parent.send('PATCH', '/v1/family', { name: 'Secret Garden', lat: 52.520008 });
    await parent.call('GET /v1/atlas/12/:x/:y', { params: { x: '2200', y: '1343' } });
    await parent.send('GET', '/v1/unknown/52.520008?x=Hauptstrasse');
    const lines = world.log.map((l) => JSON.parse(l) as { route?: string; network?: string; time?: number });
    // the time could contain the number of the tile by chance
    const log = lines.map(({ time: _, ...line }) => JSON.stringify(line)).join('\n');
    expect(log).toContain('/v1/atlas/12/:x/:y');
    for (const secret of [
      'Secret Garden',
      '52.520008',
      'Hauptstrasse',
      '2200',
      '1343',
      parent.session!.token,
      parent.session!.secret,
      parent.address,
    ])
      expect(log).not.toContain(secret);
    // a region pack is not even connected with a network or a request
    for (const line of lines.filter((l) => l.route?.startsWith('/v1/atlas')))
      expect(line).not.toHaveProperty('network');
    expect(lines.find((l) => l.route === '/v1/family')?.network).toMatch(/\.0\/24$/);
  });
});
