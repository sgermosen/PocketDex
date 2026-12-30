/**
 * A request that was asked for a moment before a decision, and carried out after it: it waited at the locked row, and the
 * door had let it in already. On a real PostgreSQL it really waits there, see support/during.ts.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buy, buyer, outfit } from '../shop/support.ts';
import { duringChange } from '../support/during.ts';
import type { Answer, Phone } from '../support/phone.ts';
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

type Request = () => Promise<Answer<unknown>>;

describe('what a family asks for in the moment of its pause', () => {
  const during = async (parent: Phone, request: Request): Promise<Answer<unknown>> => {
    let answer!: Answer<unknown>;
    await duringChange(
      world.db,
      [
        `WITH held AS (SELECT p.id FROM families f JOIN players p ON p.family_id = f.id WHERE p.id = $1 FOR NO KEY UPDATE OF f)
         UPDATE players SET suspended = TRUE, paused_at = 1, paused_why = 'contact' WHERE id IN (SELECT id FROM held)`,
        [parent.id],
      ],
      async () => {
        answer = await request();
      },
    );
    return answer;
  };

  it.each(['play', 'the name of the family', 'the profile of a child', 'the rules', 'the money'])(
    'is not carried out any more: %s',
    async (what) => {
      const parent = await world.parent();
      const kid = await world.kid(parent);
      const params = { id: kid.id };
      const { rev } = await parent.ok('GET /v1/player');
      const family = () =>
        world.db.query(
          `SELECT f.name_enc, f.purchases, f.cap_cents, p.id, p.rev, p.nickname, p.state FROM families f
           JOIN players p ON p.family_id = f.id WHERE f.id = (SELECT family_id FROM players WHERE id = $1) ORDER BY p.id`,
          [parent.id],
        );
      const before = await family();
      const requests: Record<string, Request> = {
        play: () => parent.sync(rev, parent.queue([{ type: 'profile.update', patch: { nickname: 'Merry Kite' } }])),
        'the name of the family': () => parent.call('PATCH /v1/family', { body: { name: 'Hedgehogs' } }),
        'the profile of a child': () =>
          parent.call('PATCH /v1/family/players/:id', { params, body: { nickname: 'Merry Kite' } }),
        'the rules': () => parent.call('PUT /v1/family/players/:id/safety', { params, body: { quietFrom: 1_260 } }),
        'the money': () => parent.call('PUT /v1/family/players/:id/safety', { params, body: { monthlyCapCents: 100 } }),
      };
      expect(await during(parent, requests[what]!)).toMatchObject({ status: 403, error: 'suspended' });
      expect(await family()).toEqual(before);
    },
  );
});

describe('what a colleague asks for in the moment of being switched off', () => {
  it.each(['a gift', 'a yes', 'a pause', 'the end of a pause', 'a pause for a family', 'harmless', 'a refund'])(
    'is not carried out any more: %s',
    async (what) => {
      const leaving = await colleague(world, 'support');
      const parent = await buyer(world);
      const params = { id: parent.id };
      const reason = 'For my own family';
      const bought = await buy(world, parent, outfit(world).id);
      const large = { grants: [{ type: 'pass' as const, days: 30 }], reason };
      await mia.phone.ok('POST /admin/api/players/:id/grant', { params, body: large });
      const waiting = (await mia.phone.ok('GET /admin/api/grants')).find((g) => g.playerId === parent.id);
      if (what === 'the end of a pause')
        await mia.phone.ok('POST /admin/api/players/:id/suspend', {
          params,
          body: { suspended: true, reason, why: 'robot' },
        });
      const desk = leaving.phone;
      const requests: Record<string, Request> = {
        'a gift': () =>
          desk.call('POST /admin/api/players/:id/grant', {
            params,
            body: { grants: [{ type: 'buttons', amount: 400 }], reason },
          }),
        'a yes': () =>
          desk.call('POST /admin/api/grants/:id', { params: { id: waiting!.id }, body: { approve: true } }),
        'a pause': () =>
          desk.call('POST /admin/api/players/:id/suspend', { params, body: { suspended: true, reason, why: 'robot' } }),
        'the end of a pause': () =>
          desk.call('POST /admin/api/players/:id/suspend', { params, body: { suspended: false, reason } }),
        'a pause for a family': () =>
          desk.call('POST /admin/api/players/:id/suspend-family', {
            params,
            body: { suspended: true, reason, why: 'robot' },
          }),
        harmless: () => desk.call('POST /admin/api/risk/:id', { params, body: { decision: 'clear', note: reason } }),
        'a refund': () =>
          desk.call('POST /admin/api/orders/:id/refund', { params: { id: bought.id }, body: { reason } }),
      };
      const seen = () =>
        world.db.query(
          `SELECT p.rev, p.suspended, p.risk_cleared_at, o.status, (SELECT count(*) FROM pending_grants g WHERE g.player_id = p.id) AS gifts
           FROM players p JOIN orders o ON o.player_id = p.id WHERE p.id = $1`,
          [parent.id],
        );
      const before = await seen();
      let answer!: Answer<unknown>;
      await duringChange(
        world.db,
        [
          `WITH held AS (SELECT id FROM players WHERE id = $1 FOR UPDATE),
             off AS (UPDATE staff SET disabled = TRUE WHERE id = $2 AND EXISTS (SELECT 1 FROM held) RETURNING id)
           DELETE FROM staff_sessions WHERE staff_id IN (SELECT id FROM off)`,
          [parent.id, leaving.id],
        ],
        async () => {
          answer = await requests[what]!();
        },
      );
      expect(answer).toMatchObject({ status: 401, error: 'session' });
      expect(await seen()).toEqual(before);
      expect(
        await world.db.query("SELECT 1 FROM audit WHERE staff_id = $1 AND action !~ '^(login|otp|password)'", [
          leaving.id,
        ]),
      ).toEqual([]);
    },
  );
});

describe('two colleagues who see the same player in the risk queue', () => {
  const settle = (
    { phone }: Colleague,
    { id }: Phone,
    body: { decision: 'clear' } | { decision: 'suspend'; why: 'robot' },
  ) => phone.call('POST /admin/api/risk/:id', { params: { id }, body: { ...body, note: 'Looked at it twice' } });
  const stateOf = async ({ id }: Phone) => {
    const [row] = await world.db.query<{ suspended: boolean; cleared: boolean }>(
      'SELECT suspended, risk_cleared_at IS NOT NULL AS cleared FROM players WHERE id = $1',
      [id],
    );
    const lines = await world.db.query<{ action: string }>(
      "SELECT action FROM audit WHERE target = $1 AND action LIKE 'risk.%' ORDER BY id",
      [id],
    );
    return { ...row!, last: lines.at(-1)?.action };
  };

  it('and disagree: whoever says "harmless" after the pause hears that something has changed', async () => {
    const parent = await world.parent();
    expect((await settle(mia, parent, { decision: 'suspend', why: 'robot' })).status).toBe(200);
    expect(await settle(mia, parent, { decision: 'clear' })).toMatchObject({ status: 409, error: 'conflict' });
    expect(await stateOf(parent)).toEqual({ suspended: true, cleared: false, last: 'risk.suspend' });
  });

  it('and press in the same moment: the log ends with what is true', async () => {
    const tom = await colleague(world, 'support');
    for (let round = 0; round < 6; round++) {
      const parent = await world.parent();
      const pause = () => settle(mia, parent, { decision: 'suspend', why: 'robot' });
      const clear = () => settle(tom, parent, { decision: 'clear' });
      await Promise.all(round % 2 ? [pause(), clear()] : [clear(), pause()]);
      expect(await stateOf(parent)).toMatchObject({ suspended: true, last: 'risk.suspend' });
    }
  });
});
