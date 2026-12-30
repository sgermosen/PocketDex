/** Every field of the support team with rubbish in it, and how often somebody may ask: a stolen session gets no further. */
import { randomUUID } from 'node:crypto';
import type { Grant } from '@game/core';
import { BALANCE, HOUR, MINUTE } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signal } from '../../src/services/signals.ts';
import { buy, buyer, outfit } from '../shop/support.ts';
import type { Answer, Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { colleague } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { office } from './support.ts';

let world: World;
let mia: Colleague;
let parent: Phone;
let orderId: string;
let requestId: string;
beforeAll(async () => {
  world = await startWorld();
  mia = await colleague(world, 'support');
  const tom = await colleague(world, 'support');
  parent = await buyer(world);
  orderId = (await buy(world, parent, outfit(world).id)).id;
  await signal(world.db, parent.id, 'forged', 'sys.grant', world.clock.now());
  await tom.phone.ok('POST /admin/api/players/:id/grant', {
    params: { id: parent.id },
    body: { grants: [{ type: 'pot' }], reason: 'Lost a pot' },
  });
  requestId = (await tom.phone.ok('GET /admin/api/grants'))[0]!.id;
});
afterAll(() => world?.close());

const send = (method: 'GET' | 'POST', path: string, body?: unknown): Promise<Answer<{ message: string }>> =>
  mia.phone.send(method, `/admin/api/${path}`, body);
const REFUSED = { status: 400, error: 'invalid' };
/** All that a request of the support team could change. */
const everything = async (): Promise<unknown[]> => {
  const tables = ['SELECT state, rev, suspended, risk_cleared_at FROM players', 'SELECT id, status, note FROM orders'];
  tables.push('SELECT * FROM pending_grants', 'SELECT count(*) FROM audit', 'SELECT count(*) FROM ledger');
  return Promise.all(tables.map((sql) => world.db.query(sql)));
};
/** No request of `work` is more than a no, and nothing is different afterwards. */
async function changesNothing(work: () => Promise<void>): Promise<void> {
  const before = await everything();
  await work();
  expect(await everything()).toEqual(before);
}

const good = (): Grant => ({ type: 'buttons', amount: 1 });
const REASON = 'Lost on the way home';

describe('rubbish', () => {
  it('instead of an id is refused by every route', () =>
    changesNothing(async () => {
      const actions: Array<[method: 'GET' | 'POST', path: (id: string) => string, body?: object]> = [
        ['GET', (id) => `players/${id}`],
        ['POST', (id) => `players/${id}/grant`, { grants: [good()], reason: REASON }],
        ['POST', (id) => `players/${id}/suspend`, { suspended: true, reason: REASON, why: 'robot' }],
        ['POST', (id) => `players/${id}/suspend-family`, { suspended: true, reason: REASON, why: 'robot' }],
        ['POST', (id) => `grants/${id}`, { approve: true }],
        ['POST', (id) => `risk/${id}`, { decision: 'suspend', note: REASON, why: 'app' }],
        ['POST', (id) => `orders/${id}/refund`, { reason: REASON }],
      ];
      const ids = [
        '1',
        'null',
        `${parent.id}x`,
        parent.id.slice(1),
        `${parent.id}%00`,
        `'%20OR%201=1--`,
        '%25',
        '..%2F',
      ];
      for (const [method, path, body] of actions) {
        for (const id of ids) expect(await send(method, path(id), body), path(id)).toMatchObject(REFUSED);
        // a good id of something else leads nowhere
        for (const id of [randomUUID(), mia.id])
          expect(await send(method, path(id), body), path(id)).toMatchObject({ status: 404, error: 'notFound' });
      }
    }));

  it('in a search or behind a cursor is refused or finds nobody', async () => {
    const id = randomUUID();
    const cursors = ['', 'x', '1', `1.${id}x`, `-1.${id}`, `1e3.${id}`, `.${id}`, `1.${id.toUpperCase()}`, `1.2.${id}`];
    for (const list of ['players', 'orders']) {
      for (const cursor of [...cursors, `${'9'.repeat(16)}.${id}`, `1.${id}'--`])
        expect(await send('GET', `${list}?${new URLSearchParams({ cursor })}`), cursor).toMatchObject(REFUSED);
      expect((await send('GET', `${list}?cursor=${'9'.repeat(15)}.${id}`)).status).toBe(200);
      expect(await send('GET', `${list}?cursor=1.${id}&cursor=2.${id}`)).toMatchObject(REFUSED);
      expect(await send('GET', `${list}?limit=1000000`)).toMatchObject(REFUSED);
    }
    expect(await send('GET', `players?query=${'a'.repeat(255)}`)).toMatchObject(REFUSED);
    expect(await send('GET', 'players?query=a&query=b')).toMatchObject(REFUSED);
    for (const query of ['\u0000', '\u202e', '\\', '%%', 'a\u0000b', "';--", '{}', '\n@\n', '\ufffd', '\u{1f3a9}'])
      expect((await send('GET', `players?${new URLSearchParams({ query })}`)).status, query).toBe(200);
    // nothing but spaces is no search at all: the page sends that when somebody has emptied the field
    expect((await send('GET', 'players?query=%20')).body).toEqual((await send('GET', 'players')).body);
  });

  it('instead of a gift is refused', () =>
    changesNothing(async () => {
      const { grantMax } = BALANCE.limits;
      const gifts: unknown[] = [
        undefined,
        null,
        {},
        'pot',
        [],
        [null],
        [[]],
        ['pot'],
        [{}],
        [{ type: 'love' }],
        [{ type: ['pot'] }],
        [{ type: '__proto__' }],
        [{ type: 'pot', amount: 1 }],
        [{ type: 'buttons' }],
        ...[0, -1, 1.5, grantMax + 1, 1e300, '5', null, [5], true].map((amount) => [{ type: 'buttons', amount }]),
        [{ type: 'buttons', amount: 1, reason: 'x' }],
        [{ type: 'item', id: 'popcorn' }],
        ...['', 'x'.repeat(81), 7, null, {}, ['popcorn']].map((id) => [{ type: 'item', id, qty: 1 }]),
        [{ type: 'creature', speciesId: 'snoozle', level: 50 }],
        [{ type: 'creature', speciesId: 'snoozle', sparkling: true }],
        [{ type: 'seed', speciesId: 'snoozle' }],
        [{ type: 'pass', days: 0 }],
        // one that is wrong takes all the others along
        [good(), good(), { type: 'light', amount: -5 }],
        Array.from({ length: 21 }, good),
      ];
      for (const grants of gifts)
        expect(
          await send('POST', `players/${parent.id}/grant`, { grants, reason: REASON }),
          JSON.stringify(grants),
        ).toMatchObject(REFUSED);
    }));

  it('instead of a reason is refused, and the answer says what is wrong with it', () =>
    changesNothing(async () => {
      const wrong: Array<[typed: unknown, says: string]> = [
        ['', 'write at least 5 characters'],
        ['oops', 'write at least 5 characters'],
        ['   a b   ', 'write at least 5 characters'],
        ['\u0000\u0001\u0002\u0003\u0004\u0005', 'write at least 5 characters'],
        // what nobody can see: no width at all, soft hyphens, empty letters of Hangul and Braille, tags, private signs
        ...[...'\u200b\u200d\u2060\u00ad\u3164\uffa0\u115f\u2800\ufe0f\u034f\u180e\u{e0041}\ue000\ufff9'].map(
          (sign): [string, string] => [`${sign.repeat(4)} hey ${sign.repeat(4)}`, 'write at least 5 characters'],
        ),
        ['x'.repeat(301), 'write at most 300 characters'],
        ['x'.repeat(100_000), 'write at most 300 characters'],
        ['Wrote from rose@example.com', 'leave out email addresses'],
        [undefined, ''],
        [null, ''],
        [12345, ''],
        [['Lost on the way home'], ''],
      ];
      for (const [typed, says] of wrong)
        for (const [path, body] of [
          [`players/${parent.id}/grant`, { grants: [good()], reason: typed }],
          [`players/${parent.id}/suspend`, { suspended: true, reason: typed, why: 'robot' }],
          [`players/${parent.id}/suspend-family`, { suspended: true, reason: typed, why: 'robot' }],
          [`risk/${parent.id}`, { decision: 'suspend', note: typed, why: 'app' }],
          [`orders/${orderId}/refund`, { reason: typed }],
        ] as const) {
          const answer = await send('POST', path, body);
          expect(answer, `${path} ${String(typed).slice(0, 30)}`).toMatchObject(REFUSED);
          expect(answer.body.message).toContain(says);
          expect(answer.body.message).not.toContain('rose');
        }
    }));

  it('in any other field is refused as well', () =>
    changesNothing(async () => {
      const wrong: Array<[path: string, body: unknown]> = [
        ...[undefined, null, 'true', 1, 0, [], {}].map((v): [string, object] => [
          `grants/${requestId}`,
          { approve: v },
        ]),
        [`grants/${requestId}`, { approve: true, by: 'somebody else' }],
        [`grants/${requestId}`, undefined],
        [`grants/${requestId}`, []],
        ...[undefined, null, 'false', 0].map((v): [string, object] => [
          `players/${parent.id}/suspend`,
          { suspended: v, reason: REASON },
        ]),
        // the family must be told something, or a person has to say why not
        ...[undefined, null, '', 'spam', 'Danger', 1, ['robot']].flatMap(
          (v): Array<[string, object]> => [
            [`players/${parent.id}/suspend`, { suspended: true, reason: REASON, why: v }],
            [`players/${parent.id}/suspend-family`, { suspended: true, reason: REASON, why: v }],
            [`risk/${parent.id}`, { decision: 'suspend', note: REASON, why: v }],
          ],
        ),
        [`players/${parent.id}/suspend`, { suspended: false, reason: REASON, why: 'robot' }],
        [`players/${parent.id}/suspend`, { suspended: true, reason: REASON, why: 'robot', family: true }],
        [`risk/${parent.id}`, { decision: 'clear', note: REASON, why: 'robot' }],
        ...[undefined, null, 'delete', 'CLEAR', ['clear']].map((v): [string, object] => [
          `risk/${parent.id}`,
          { decision: v, note: REASON },
        ]),
        [`risk/${parent.id}`, { decision: 'clear', reason: REASON }],
        [`orders/${orderId}/refund`, { reason: REASON, note: 'refunded by the store' }],
        [`orders/${orderId}/refund`, { reason: REASON, cents: 1 }],
      ];
      for (const [path, body] of wrong)
        expect(await send('POST', path, body), JSON.stringify(body)).toMatchObject(REFUSED);
    }));

  it('that nobody can see becomes a space in the log, and the longest reason fits', async () => {
    const reasons: Array<[typed: string, kept: string]> = [
      ['  Lost\u0000 on\u202e the\n\n way\ud83d home  ', 'Lost on the way home'],
      ['Perdió su sombrero 🎩 “ayer”', 'Perdió su sombrero 🎩 “ayer”'],
      // a joiner makes one picture of three, and belongs to it
      ['Lost 👨‍👩‍👧', 'Lost 👨‍👩‍👧'],
      ['x'.repeat(300), 'x'.repeat(300)],
      ['Saw me@ home, @ noon', 'Saw me@ home, @ noon'],
    ];
    for (const [reason, kept] of reasons) {
      const body = { grants: [good()], reason };
      expect((await send('POST', `players/${parent.id}/grant`, body)).status).toBe(200);
      const [line] = await world.db.query<{ reason: string }>(
        "SELECT detail ->> 'reason' AS reason FROM audit ORDER BY id DESC LIMIT 1",
      );
      expect(line!.reason).toBe(kept);
      const [booked] = await world.db.query<{ reason: string }>('SELECT reason FROM ledger ORDER BY id DESC LIMIT 1');
      expect(booked!.reason.startsWith('support:')).toBe(true);
    }
  });

  it('is never a fault of the server', () => {
    expect(world.log.filter((line) => line.includes('unexpected error'))).toEqual([]);
  });
});

describe('how often somebody may ask', () => {
  /** Asks until it is too much, and says how often it went well. */
  async function until429(strict: World, ask: () => Promise<Answer<unknown>>, pause = 0): Promise<number> {
    for (let n = 0; n < 400; n++) {
      strict.clock.advance(pause);
      const { status, error } = await ask();
      if (status === 429) {
        expect(error).toBe('slowDown');
        return n;
      }
    }
    return Number.POSITIVE_INFINITY;
  }

  it(
    'is counted for each session and each kind of request',
    () =>
      office(
        async (strict) => {
          const [ada, ben] = [await colleague(strict, 'support'), await colleague(strict, 'support')];
          const family = await strict.parent();
          const params = { id: family.id };
          const by = ({ phone }: Colleague) => ({
            find: () => phone.call('GET /admin/api/players', { query: { query: 'otter' } }),
            open: () => phone.call('GET /admin/api/players/:id', { params }),
            give: () =>
              phone.call('POST /admin/api/players/:id/grant', { params, body: { grants: [good()], reason: REASON } }),
            pause: () =>
              phone.call('POST /admin/api/players/:id/suspend', { params, body: { suspended: false, reason: REASON } }),
            settle: () => phone.call('POST /admin/api/risk/:id', { params, body: { decision: 'clear', note: REASON } }),
            refund: () =>
              phone.call('POST /admin/api/orders/:id/refund', {
                params: { id: randomUUID() },
                body: { reason: REASON },
              }),
          });
          const asks = by(ada);
          expect(await until429(strict, asks.find)).toBe(120);
          strict.clock.advance(MINUTE);
          expect((await asks.find()).status).toBe(200);
          // slowly enough for the limit that every session has, so that only the own one of this route is left
          expect(await until429(strict, asks.open, 500)).toBe(300);
          for (const ask of [asks.give, asks.pause, asks.settle, asks.refund])
            expect(await until429(strict, ask, 500)).toBe(60);
          // somebody else at another desk notices nothing of it
          for (const ask of Object.values(by(ben))) expect([200, 404]).toContain((await ask()).status);
          strict.clock.advance(HOUR);
          for (const ask of Object.values(asks)) expect([200, 404]).toContain((await ask()).status);
        },
        { RATE_LIMIT_SCALE: '1' },
      ),
    // seven hundred signed requests
    60_000,
  );
});

it('leaves nothing of what somebody has typed in the lines of the server', () => {
  expect(world.log.join('\n')).not.toMatch(/example\.com|Lost on the way|popcorn|Lost a pot/);
});
