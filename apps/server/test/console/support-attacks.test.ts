/** Ways around the rules of the support team that somebody has tried who did not build them. */
import type { Grant } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { colleague } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World;
let mia: Colleague;
beforeAll(async () => {
  world = await startWorld();
  mia = await colleague(world, 'support');
});
afterAll(() => world?.close());

const give = (to: Phone, grants: Grant[], reason = 'Lost on the way home') =>
  mia.phone.call('POST /admin/api/players/:id/grant', { params: { id: to.id }, body: { grants, reason } });

describe('exploring', () => {
  it('a reason that nobody can read', async () => {
    const parent = await world.parent();
    const invisible: Record<string, string> = {
      zeroWidthSpace: '\u200b',
      joiner: '\u200d',
      wordJoiner: '\u2060',
      softHyphen: '\u00ad',
      hangulFiller: '\u3164',
      halfwidthFiller: '\uffa0',
      choseong: '\u115f',
      variation: '\ufe0f',
      grapheme: '\u034f',
      tag: '\u{e0020}',
      braille: '\u2800',
      mongolian: '\u180e',
      noBreak: '\u00a0',
      bom: '\ufeff',
      invisibleTimes: '\u2062',
      interlinear: '\ufff9',
      privateUse: '\ue000',
      unassigned: '\u0378',
    };
    for (const [name, sign] of Object.entries(invisible)) {
      const { status } = await give(parent, [{ type: 'buttons', amount: 1 }], sign.repeat(5));
      console.log('REASON', name, status);
    }
  });

  it('ten grand seeds', async () => {
    const parent = await world.parent();
    const answer = await give(parent, [{ type: 'item', id: 'seed-grand', qty: 10 }]);
    const { state } = await parent.ok('GET /v1/player');
    console.log('SEEDS', answer.status, JSON.stringify(answer.body), state.bag['seed-grand'], JSON.stringify(state.pots));
  });

  it('words of a phone in the risk queue', async () => {
    const parent = await world.parent();
    const { rev } = await parent.ok('GET /v1/player');
    const queue = parent.queue([{ type: 'sys.call rose@example.com, 600 000 000' } as never]);
    const played = await parent.sync(rev, queue);
    console.log('SYNC', played.status, JSON.stringify(played.body.results));
    const rows = await mia.phone.ok('GET /admin/api/risk');
    console.log('QUEUE', JSON.stringify(rows.find((r) => r.playerId === parent.id)?.signals));
    for (const type of ['sys.' + '\u0000'.repeat(4), 'sys.\ud83d', 7, null, ['sys.grant'], { a: 1 }]) {
      const { rev: now } = await parent.ok('GET /v1/player');
      const answer = await parent.sync(now, parent.queue([{ type } as never]));
      console.log('TYPE', JSON.stringify(type), answer.status, answer.error);
    }
  });
  it('nothing broke', () => {
    console.log(world.log.filter((line) => line.includes('unexpected error')).join('\n').slice(0, 2_000));
  });
});
expect(true).toBe(true);
