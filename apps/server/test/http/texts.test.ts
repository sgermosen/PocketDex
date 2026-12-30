import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { refuseBrokenTexts } from '../../src/http/texts.ts';
import { readMessage } from '../../src/services/line-messages.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

describe('a text that no database can keep', () => {
  it.each([['a\0b'], ['\ud83d'], [{ note: ['b\ude00'] }], [{ day: { 'a\0b': 1 } }], [{ '\ud83d!': [] }]])(
    'is found in %j',
    (value) => {
      expect(() => refuseBrokenTexts(1, value)).toThrow(/cannot be kept/);
    },
  );

  it('is none with whole signs only, however strange they are', () => {
    refuseBrokenTexts(undefined, null, { 'Fuchs 🦊': ['ñ\n\t', '👩‍👧', '\ufffd', '\u202e', '\uffff', 7, true] });
  });

  it('is refused on the open line', () => {
    expect(() => readMessage('{"t":"party.join","code":"\\u0000"}', () => false)).toThrow(/cannot be kept/);
  });
});

describe('every route of the game', () => {
  let world: World;
  beforeAll(async () => {
    world = await startWorld();
  });
  afterAll(() => world?.close());

  it('refuses it, and calls it no mistake of ours', async () => {
    const parent = await world.parent();
    const before = world.log.length;
    const cmd = { type: 'sys.\0' };
    const save = { schema: 1, guest: true, id: 'guest', day: { uses: { 'half \ud83d': 1 } } };
    const answers = await Promise.all([
      parent.send('POST', '/v1/player/sync', { rev: 1, commands: [{ id: 'cmd-00001', at: 1, tz: 0, cmd }] }),
      parent.send('POST', '/v1/player/import', { state: save }, { needsProof: true }),
      parent.send('GET', '/v1/family/report?note=%00'),
      parent.send('GET', '/v1/atlas/12/%00/1'),
    ]);
    for (const answer of answers) expect(answer).toMatchObject({ status: 400, error: 'invalid' });
    expect(world.log.slice(before).filter((line) => line.includes('"level":50'))).toEqual([]);
  });
});
