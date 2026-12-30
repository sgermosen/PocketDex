/**
 * The support team is busy with the same few families, at once and at random: gives, decides, pauses, forgets points and
 * gives money back, while the phones play and buy and the store repeats and mixes up its messages. Whatever comes first,
 * at the end everybody owns what the books say, every gift has its line in the log and every line its gift, nothing large
 * came from one person alone, and no two requests have waited for each other. On a real PostgreSQL they overlap:
 *
 *   ROUNDS=300 SEED=7 TEST_DATABASE_URL=... npx vitest run --project server console/support-storm
 */
import type { Grant, OfferDef } from '@game/core';
import { BALANCE, Rng, storeProductId } from '@game/core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { StoreNotice } from '../../src/adapters.ts';
import { compareLedger } from '../../src/services/ledger.ts';
import type { SignalRule } from '../../src/services/signals.ts';
import { SIGNAL_POINTS, signal } from '../../src/services/signals.ts';
import { buyer, confirm, order, pack, pass, sellShortcuts } from '../shop/support.ts';
import type { Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { colleague } from '../support/staff.ts';
import { watchCircles } from '../support/waiting.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

const ROUNDS = Number(process.env['ROUNDS'] ?? 25);
const SEED = Number(process.env['SEED'] ?? 20270310);
const AT_ONCE = 12;

let world: World;
beforeAll(async () => {
  world = await startWorld();
  await sellShortcuts(world, true);
});
afterAll(() => world?.close());

/** A line of the log about a gift. */
interface Line {
  staff_id: string;
  action: string;
  target: string;
  detail: { grants: Grant[]; status?: string; requestedBy?: string };
}
const sum = (lines: Line[], type: 'buttons' | 'item'): number =>
  lines
    .flatMap(({ detail }) => detail.grants)
    .reduce((n, g) => n + (g.type !== type ? 0 : g.type === 'item' ? g.qty : g.type === 'buttons' ? g.amount : 0), 0);

it('leaves everybody with what the books and the log say after a storm of help', async () => {
  const rng = new Rng(SEED);
  const team: Colleague[] = [];
  for (const role of ['support', 'support', 'support', 'owner'] as const) team.push(await colleague(world, role));
  const parents = [await buyer(world), await buyer(world)];
  const players: Phone[] = [...parents];
  for (const parent of parents) for (let i = 0; i < 2; i++) players.push(await world.kid(parent));
  const leaving = players.at(-1)!;
  /** Never paused, because somebody has to say goodbye. */
  const awake = parents.at(-1)!;
  const treat = world.services.live.content.offers.find((o) => o.price.currency === 'buttons' && !o.minLevel)!;
  const bought: Array<{ transactionId: string; orderId: string; productId: string }> = [];

  const circles = watchCircles(world.db);
  const heard = new Map<string, number>();
  const note = <A extends { status: number; error?: string | undefined }>(what: string, answer: A): A => {
    const key = `${what} ${answer.error ?? answer.status}`;
    heard.set(key, (heard.get(key) ?? 0) + 1);
    expect([200, 400, 403, 404, 409], key).toContain(answer.status);
    return answer;
  };
  const give = async ({ phone }: Colleague, { id }: Phone, grant: Grant): Promise<void> => {
    const body = { grants: [grant], reason: 'Lost in a storm' };
    const { body: said } = note(
      'give',
      await phone.call('POST /admin/api/players/:id/grant', { params: { id }, body }),
    );
    if (said.status) heard.set(said.status, 1);
  };
  const decide = async ({ phone }: Colleague): Promise<void> => {
    const waiting = await phone.ok('GET /admin/api/grants');
    if (!waiting.length) return;
    // mostly the newest ones, so that several people want to decide about the same
    const { id } = waiting[rng.int(0, Math.min(2, waiting.length - 1))]!;
    const approve = rng.chance(0.6);
    note(approve ? 'yes' : 'no', await phone.call('POST /admin/api/grants/:id', { params: { id }, body: { approve } }));
  };
  const play = async (player: Phone): Promise<void> => {
    const answer = await player.call('GET /v1/player');
    if (player === leaving && answer.error === 'session') return;
    const { body, status } = note('player', answer);
    if (status !== 200) return;
    const commands = player.queue([{ type: 'shop.buy', offer: treat.id }]);
    note('play', await player.sync(body.rev, commands));
  };
  const buy = async (parent: Phone, player: Phone): Promise<void> => {
    const offer = rng.chance(0.5) ? pass(world) : pack(world);
    const { body, status } = note('order', await order(parent, offer.id, player.id));
    if (status !== 200) return;
    const receipt = world.store.pay(body);
    const transactionId = world.store.transactionOf(receipt);
    bought.push({ transactionId, orderId: body.orderId, productId: storeProductId(offer.id) });
    note('confirm', await confirm(parent, body.orderId, receipt));
  };
  const hearFromStore = async (): Promise<void> => {
    if (!bought.length) return;
    const kind = rng.pick(['refund', 'purchase', 'purchase'] as const);
    const again = kind === 'purchase' && rng.chance(0.5);
    const notices: StoreNotice[] = [{ kind, ...rng.pick(bought), ...(again ? { again } : {}) }];
    const headers = { authorization: 'Bearer from-the-store' };
    const answer = await world.phone().send('POST', '/v1/store/google/notifications', { notices }, { headers });
    note(again ? 'again' : kind, answer);
  };
  const step = async (): Promise<void> => {
    const [me, player, parent] = [rng.pick(team), rng.pick(players), rng.pick(parents)];
    const [params, what] = [{ id: player.id }, rng.int(0, 21)];
    if (what < 5) await give(me, player, { type: 'buttons', amount: rng.int(1, 200) });
    else if (what < 7) await give(me, player, { type: 'item', id: 'popcorn', qty: rng.int(1, 5) });
    else if (what < 9) await give(me, player, { type: 'buttons', amount: rng.int(501, 900) });
    else if (what < 12) await decide(me);
    else if (what < 14) {
      const body = { suspended: player !== awake && rng.chance(0.4), reason: 'Paused in a storm' };
      note('pause', await me.phone.call('POST /admin/api/players/:id/suspend', { params, body }));
    } else if (what < 15) {
      const decision = player !== awake && rng.chance(0.3) ? 'suspend' : 'clear';
      const body = { decision, note: 'Only the storm' } as const;
      note(decision, await me.phone.call('POST /admin/api/risk/:id', { params, body }));
    } else if (what < 16) {
      const rule = rng.pick(Object.keys(SIGNAL_POINTS) as SignalRule[]);
      if (player !== leaving) await signal(world.db, player.id, rule, 'storm', world.clock.now());
      note('queue', await me.phone.call('GET /admin/api/risk'));
      note('look', await me.phone.call('GET /admin/api/players/:id', { params }));
    } else if (what < 18) await play(player);
    else if (what < 19) await buy(parent, player);
    else if (what < 20) await hearFromStore();
    else if (what < 21 && bought.length) {
      const { orderId: id } = rng.pick(bought);
      const body = { reason: 'Given back in a storm' };
      note('give back', await me.phone.call('POST /admin/api/orders/:id/refund', { params: { id }, body }));
    } else {
      // from the family down to the player: the other end of the order of locks
      const body = { quietFrom: rng.int(1200, 1300) };
      note('rules', await parent.call('PUT /v1/family/players/:id/safety', { params, body }));
    }
  };
  for (let round = 0; round < ROUNDS; round++) {
    world.clock.advance(10_000);
    const work = Array.from({ length: AT_ONCE }, step);
    // in the middle of it all one child leaves for good
    if (round === Math.floor(ROUNDS * 0.6)) {
      const [params, body] = [{ id: leaving.id }, { password: awake.password }];
      await awake.ok('DELETE /v1/family/players/:id', { params, body });
    }
    await Promise.all(work);
  }
  await world.settled();
  expect(circles()).toBe(0);
  console.log(Object.fromEntries([...heard].sort()));

  const lines = await world.db.query<Line>(
    "SELECT staff_id, action, target, detail FROM audit WHERE action IN ('player.grant', 'grant.approve', 'grant.reject') ORDER BY id",
  );
  const waiting = await world.db.query<{ player_id: string }>('SELECT player_id FROM pending_grants');
  for (const { id } of players) {
    const [row] = await world.db.query<{ suspended: boolean }>('SELECT suspended FROM players WHERE id = $1', [id]);
    if (!row) {
      expect(id).toBe(leaving.id);
      expect(waiting.filter((w) => w.player_id === id)).toEqual([]);
      continue;
    }
    const mine = lines.filter((line) => line.target === id);
    const of = (action: string, status?: string) =>
      mine.filter((line) => line.action === action && line.detail.status === status);
    const [alone, asked] = [of('player.grant', 'granted'), of('player.grant', 'pending')];
    const [yes, no] = [of('grant.approve'), of('grant.reject')];
    // every request has one end or still waits, and the second person is a second person
    expect(asked).toHaveLength(yes.length + no.length + waiting.filter((w) => w.player_id === id).length);
    for (const line of yes) expect(line.staff_id).not.toBe(line.detail.requestedBy);
    expect(sum(alone, 'buttons')).toBeLessThanOrEqual(BALANCE.support.amount);
    expect(sum(alone, 'item')).toBeLessThanOrEqual(BALANCE.support.items);

    const { state } = await world.services.players.read(world.db, id);
    expect(await compareLedger(world.db, id, state), id).toEqual([]);
    const [booked] = await world.db.query<{ buttons: number; popcorn: number }>(
      `SELECT COALESCE(sum(delta) FILTER (WHERE currency = 'buttons'), 0) AS buttons,
         COALESCE(sum(delta) FILTER (WHERE currency = 'item:popcorn'), 0) AS popcorn
       FROM ledger WHERE player_id = $1 AND reason LIKE 'support:%'`,
      [id],
    );
    const arrived = [...alone, ...yes];
    expect(booked).toEqual({ buttons: sum(arrived, 'buttons'), popcorn: sum(arrived, 'item') });

    const [last] = await world.db.query<{ action: string }>(
      `SELECT action FROM audit WHERE target = $1 AND action IN ('player.suspend', 'player.resume', 'risk.suspend')
       ORDER BY id DESC LIMIT 1`,
      [id],
    );
    expect(row.suspended, id).toBe(!!last?.action.endsWith('.suspend'));
  }

  // what was paid is there exactly once, or was taken back, and nobody has written that twice
  const orders = await world.db.query<{
    id: string;
    status: string;
    offer: OfferDef;
    net: object;
    went: number;
    lines: number;
  }>(
    `SELECT o.id, o.status, o.offer,
       (SELECT COALESCE(json_object_agg(n.currency, n.net), '{}') FROM (
          SELECT currency, sum(delta) AS net FROM ledger WHERE reason IN ('store:' || o.id, 'refund:' || o.id)
          GROUP BY currency HAVING sum(delta) <> 0) n) AS net,
       (SELECT count(*) FROM ledger WHERE reason = 'refund:' || o.id) AS went,
       (SELECT count(*) FROM audit WHERE target = o.id::TEXT AND action = 'order.refund') AS lines
     FROM orders o WHERE o.player_id IS NOT NULL`,
  );
  for (const { id, status, offer, net, went, lines: written } of orders) {
    const content = offer.grants.map((g) =>
      g.type === 'item' ? [`item:${g.id}`, g.qty] : g.type === 'pass' ? ['pass', g.days] : ['?', 0],
    );
    expect(net, `${id} ${status}`).toEqual(status === 'granted' ? Object.fromEntries(content) : {});
    expect(written, id).toBeLessThanOrEqual(went);
  }

  // it was a storm: each of these has worked, and many others came too late
  for (const what of ['granted', 'pending', 'yes 200', 'no 200', 'yes forbidden', 'pause 200', 'clear 200', 'play 200'])
    expect([...heard.keys()]).toContain(what);
});
