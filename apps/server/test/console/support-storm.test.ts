/**
 * The support team is busy with the same few families, at once and at random: gives, decides, pauses, forgets points and
 * gives money back, while the phones play and the store repeats and mixes up its messages. Whatever comes first, at the
 * end everybody owns what the books say, every gift has its line in the log and every line its gift, nothing large came
 * from one person alone, and everything that was paid is there once or was taken back. On a real PostgreSQL they overlap:
 *
 *   ROUNDS=300 SEED=7 TEST_DATABASE_URL=... npx vitest run --project server console/support-storm
 */
import type { Grant, OfferDef, PauseRequest, RouteBody } from '@game/core';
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

const ROUNDS = Number(process.env['ROUNDS'] ?? 24);
const SEED = Number(process.env['SEED'] ?? 20270310);
const AT_ONCE = 12;
const ITEM = 'popcorn';

type Action = readonly [work: () => Promise<void>, weight: number];

let world: World;
let team: Colleague[];
/** Two families, each with a grown-up who may buy and two children. The last child leaves in the middle of the storm. */
let homes: Array<{ parent: Phone; everybody: Phone[] }>;
let players: Phone[];
beforeAll(async () => {
  world = await startWorld();
  await sellShortcuts(world, true);
  team = [];
  for (const role of ['support', 'support', 'support', 'owner'] as const) team.push(await colleague(world, role));
  homes = [];
  for (let i = 0; i < 2; i++) {
    const parent = await buyer(world);
    homes.push({ parent, everybody: [parent, await world.kid(parent), await world.kid(parent)] });
  }
  players = homes.flatMap(({ everybody }) => everybody);
});
afterAll(() => world?.close());

const rng = new Rng(SEED);
const one = <T>(list: readonly T[]): T => rng.pick(list);
const somebody = () => ({ params: { id: one(players).id } });
const desk = (): Phone => one(team).phone;

/** How often each request has ended how. */
const heard = new Map<string, number>();
function note<A extends { status: number; error?: string | undefined }>(what: string, answer: A): A {
  const key = `${what}: ${answer.error ?? answer.status}`;
  heard.set(key, (heard.get(key) ?? 0) + 1);
  expect([200, 400, 403, 404, 409], key).toContain(answer.status);
  return answer;
}

// ---------------------------------------------------------------- what happens

async function give(grant: Grant): Promise<void> {
  const body = { grants: [grant], reason: 'Lost in a storm' };
  const answer = note('give', await desk().call('POST /admin/api/players/:id/grant', { ...somebody(), body }));
  if (answer.status === 200) note(answer.body.status, answer);
}

async function decide(): Promise<void> {
  const me = desk();
  const waiting = await me.ok('GET /admin/api/grants');
  if (!waiting.length) return;
  // one of the newest, so that several people want to decide about the same
  const { id } = waiting[rng.int(0, Math.min(2, waiting.length - 1))]!;
  const approve = rng.chance(0.6);
  note(approve ? 'yes' : 'no', await me.call('POST /admin/api/grants/:id', { params: { id }, body: { approve } }));
}

/** Never the grown-up who says goodbye to a child later on. */
const mayPause = ({ id }: { id: string }): boolean => id !== homes[1]!.parent.id;

/** Not `takenOver`: it logs out the phones that play here. test/console/pause.test.ts has it. */
const why = () => one(['robot', 'contact', 'danger'] as const);

async function pause(): Promise<void> {
  const { params } = somebody();
  const reason = 'Paused in a storm';
  const body: PauseRequest =
    mayPause(params) && rng.chance(0.4) ? { suspended: true, reason, why: why() } : { suspended: false, reason };
  note('pause', await desk().call('POST /admin/api/players/:id/suspend', { params, body }));
}

async function settle(): Promise<void> {
  const { params } = somebody();
  const decision = mayPause(params) && rng.chance(0.3) ? 'suspend' : 'clear';
  const body: RouteBody<'POST /admin/api/risk/:id'> =
    decision === 'suspend' ? { decision, note: 'Only the storm', why: why() } : { decision, note: 'Only the storm' };
  note(decision, await desk().call('POST /admin/api/risk/:id', { params, body }));
}

/** The whole family at once, while others pause and let go single ones of them. */
async function pauseFamily(): Promise<void> {
  const params = { id: one(homes[0]!.everybody).id };
  const reason = 'Paused in a storm';
  const body: PauseRequest = rng.chance(0.4) ? { suspended: true, reason, why: why() } : { suspended: false, reason };
  note('pause a family', await desk().call('POST /admin/api/players/:id/suspend-family', { params, body }));
}

async function look(): Promise<void> {
  note('queue', await desk().call('GET /admin/api/risk'));
  note('look', await desk().call('GET /admin/api/players/:id', somebody()));
}

const suspect = (): Promise<void> =>
  signal(world.db, homes[0]!.parent.id, one(Object.keys(SIGNAL_POINTS) as SignalRule[]), 'storm', world.clock.now());

/** The phone spends what the support team gives. */
async function play(): Promise<void> {
  const player = one(players);
  const treat = world.services.live.content.offers.find((o) => o.price.currency === 'buttons' && !o.minLevel)!;
  const loaded = await player.call('GET /v1/player');
  if (hasLeft(player, loaded) || note('load', loaded).status !== 200) return;
  const played = await player.sync(loaded.body.rev, player.queue([{ type: 'shop.buy', offer: treat.id }]));
  if (!hasLeft(player, played)) note('play', played);
}
/** The last child, from the moment on when it says goodbye. */
const hasLeft = (player: Phone, { error }: { error: string | undefined }): boolean =>
  error === 'session' && player === players.at(-1);

const bought: Array<Required<Pick<StoreNotice, 'transactionId' | 'orderId' | 'productId'>>> = [];
async function buy(home = one(homes), { id } = one(home.everybody)): Promise<void> {
  const offer = rng.chance(0.5) ? pass(world) : pack(world);
  const { body, status } = note('order', await order(home.parent, offer.id, id));
  if (status !== 200) return;
  const receipt = world.store.pay(body);
  const { orderId } = body;
  bought.push({ transactionId: world.store.transactionOf(receipt), orderId, productId: storeProductId(offer.id) });
  note('confirm', await confirm(home.parent, orderId, receipt));
}

async function refund(): Promise<void> {
  const [params, body] = [{ id: one(bought).orderId }, { reason: 'Given back in a storm' }];
  note('refund', await desk().call('POST /admin/api/orders/:id/refund', { params, body }));
}

async function hearTheStore(): Promise<void> {
  const kind = one(['refund', 'purchase', 'purchase'] as const);
  const notices: StoreNotice[] = [{ kind, ...one(bought), again: kind === 'purchase' && rng.chance(0.5) }];
  const headers = { authorization: 'Bearer from-the-store' };
  note(
    `the store says ${kind}`,
    await world.phone().send('POST', '/v1/store/google/notifications', { notices }, { headers }),
  );
}

/** From the family down to the player: whoever does this comes from the other end. */
async function changeRules(): Promise<void> {
  const { parent, everybody } = one(homes);
  const [params, body] = [{ id: one(everybody).id }, { quietFrom: rng.int(1200, 1300) }];
  note('rules', await parent.call('PUT /v1/family/players/:id/safety', { params, body }));
}

const HELP: readonly Action[] = [
  [() => give({ type: 'buttons', amount: rng.int(1, 200) }), 5],
  [() => give({ type: 'item', id: ITEM, qty: rng.int(1, 5) }), 2],
  [() => give({ type: 'buttons', amount: rng.int(BALANCE.support.amount + 1, 900) }), 2],
  [decide, 3],
  [pause, 2],
  [pauseFamily, 1],
  [settle, 1],
  [look, 1],
  [suspect, 1],
  [play, 3],
  [refund, 1],
  [hearTheStore, 2],
];
const AT_HOME: readonly Action[] = [
  [buy, 2],
  [changeRules, 2],
];

async function storm(actions: readonly Action[]): Promise<void> {
  for (let round = 0; round < ROUNDS / 3; round++) {
    world.clock.advance(10_000);
    await Promise.all(Array.from({ length: AT_ONCE }, () => rng.weighted(actions)()));
  }
  await world.settled();
}

// ---------------------------------------------------------------- what is left of it

/** A line of the log about a gift. */
interface Line {
  staff_id: string;
  action: 'player.grant' | 'grant.approve' | 'grant.reject';
  target: string;
  detail: { grants: Grant[]; status?: 'granted' | 'pending'; requestedBy?: string };
}
const buttonsIn = (lines: Line[]): number =>
  lines.flatMap(({ detail }) => detail.grants).reduce((n, g) => n + (g.type === 'buttons' ? g.amount : 0), 0);
const itemsIn = (lines: Line[]): number =>
  lines.flatMap(({ detail }) => detail.grants).reduce((n, g) => n + (g.type === 'item' ? g.qty : 0), 0);

async function checkPlayer(id: string): Promise<void> {
  const { state, suspended } = await world.services.players.read(world.db, id);
  expect(await compareLedger(world.db, id, state)).toEqual([]);

  const lines = await world.db.query<Line>(
    "SELECT staff_id, action, detail FROM audit WHERE target = $1 AND detail ? 'grants' ORDER BY id",
    [id],
  );
  const of = (action: Line['action'], status?: string) =>
    lines.filter((line) => line.action === action && line.detail.status === status);
  const [alone, asked] = [of('player.grant', 'granted'), of('player.grant', 'pending')];
  const [yes, no] = [of('grant.approve'), of('grant.reject')];
  expect(buttonsIn(alone)).toBeLessThanOrEqual(BALANCE.support.amount);
  expect(itemsIn(alone)).toBeLessThanOrEqual(BALANCE.support.items);
  for (const line of yes) expect(line.staff_id).not.toBe(line.detail.requestedBy);
  // every request has one end, or it still waits for one
  const waiting = await world.db.query('SELECT 1 FROM pending_grants WHERE player_id = $1', [id]);
  expect(asked).toHaveLength(yes.length + no.length + waiting.length);
  const [booked] = await world.db.query(
    `SELECT COALESCE(sum(delta) FILTER (WHERE currency = 'buttons'), 0) AS buttons,
       COALESCE(sum(delta) FILTER (WHERE currency = 'item:' || $2), 0) AS items
     FROM ledger WHERE player_id = $1 AND reason LIKE 'support:%'`,
    [id, ITEM],
  );
  expect(booked).toEqual({ buttons: buttonsIn([...alone, ...yes]), items: itemsIn([...alone, ...yes]) });

  const [last] = await world.db.query<{ action: string }>(
    "SELECT action FROM audit WHERE target = $1 AND action ~ '[.](suspend|resume)$' ORDER BY id DESC LIMIT 1",
    [id],
  );
  expect(suspended).toBe(last !== undefined && last.action.endsWith('.suspend'));
}

interface Bill {
  id: string;
  player_id: string;
  status: string;
  offer: OfferDef;
  /** What came and what went, of everything that can be counted. */
  net: Record<string, number>;
  /** How often it was taken back, and how often a colleague has done that. */
  taken: number;
  refunds: number;
}
const bills = () =>
  world.db.query<Bill>(
    `SELECT o.id, o.player_id, o.status, o.offer,
       (SELECT COALESCE(json_object_agg(n.currency, n.net), '{}') FROM (
          SELECT currency, sum(delta) AS net FROM ledger WHERE reason IN ('store:' || o.id, 'refund:' || o.id)
            AND currency NOT LIKE 'cosmetic:%' GROUP BY currency HAVING sum(delta) <> 0) n) AS net,
       (SELECT count(DISTINCT id) FROM ledger WHERE reason = 'refund:' || o.id) AS taken,
       (SELECT count(*) FROM audit WHERE target = o.id::TEXT AND action = 'order.refund') AS refunds
     FROM orders o WHERE o.player_id IS NOT NULL`,
  );
const countable = ({ grants }: OfferDef): Record<string, number> =>
  Object.fromEntries(
    grants.flatMap((g) =>
      g.type === 'item' ? [[`item:${g.id}`, g.qty]] : g.type === 'pass' ? [['pass', g.days]] : [],
    ),
  );
const looksIn = ({ grants }: OfferDef): string[] => grants.flatMap((g) => (g.type === 'cosmetic' ? [g.id] : []));

async function checkBills(): Promise<void> {
  const all = await bills();
  for (const { id, status, offer, net, taken, refunds } of all) {
    expect(net, `${id} is ${status}`).toEqual(status === 'granted' ? countable(offer) : {});
    expect(refunds, id).toBeLessThanOrEqual(taken);
  }
  // several payments can bring the same look: it stays as long as one of them stands
  for (const id of new Set(all.map((bill) => bill.player_id))) {
    const { state } = await world.services.players.read(world.db, id);
    const mine = all.filter((bill) => bill.player_id === id);
    const paid = new Set(mine.filter(({ status }) => status === 'granted').flatMap(({ offer }) => looksIn(offer)));
    for (const look of new Set(mine.flatMap(({ offer }) => looksIn(offer))))
      expect(state.wardrobe.owned.includes(look), look).toBe(paid.has(look));
  }
}

it('leaves everybody with what the books and the log say after a storm of help', async () => {
  for (const home of homes) for (const player of home.everybody) await buy(home, player);
  const circles = watchCircles(world.db);
  await storm(HELP);
  // nobody has waited for somebody who waited for them
  expect(circles()).toBe(0);

  // now the grown-ups change their rules and buy things as well, and one child leaves for good
  await storm([...HELP, ...AT_HOME]);
  const [{ parent }, child] = [homes[1]!, players.at(-1)!];
  const [params, body] = [{ id: child.id }, { password: parent.password }];
  await Promise.all([storm([...HELP, ...AT_HOME]), parent.ok('DELETE /v1/family/players/:id', { params, body })]);

  for (const { id } of players.slice(0, -1)) await checkPlayer(id);
  expect(await world.db.query('SELECT 1 FROM pending_grants WHERE player_id = $1', [child.id])).toEqual([]);
  await checkBills();
  // it was a storm: each of these has worked, and many others came too late or were not allowed
  const answers = [...heard.keys()];
  for (const what of ['granted', 'pending', 'yes', 'no', 'pause', 'clear', 'play', 'refund', 'rules'])
    expect(answers).toContain(`${what}: 200`);
  expect(answers.filter((answer) => !answer.endsWith(': 200')).length).toBeGreaterThan(5);
});
