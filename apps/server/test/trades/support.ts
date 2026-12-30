/** People who trade, and somebody for everybody to lay on the table. */
import type { Creature, SafetySettings, TradeInfo } from '@game/core';
import { befriend, family } from '../friends/support.ts';
import type { Answer, Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';

/** New Brumigos that may move out, in this order. A new one sits down in the team by itself, so the team gets up. */
export async function guests(world: World, phone: Phone, ...species: string[]): Promise<string[]> {
  const { base, players } = world.services;
  return base.db.tx(async (t) => {
    const row = await players.lockOne(t, phone.id);
    const grants = species.map((speciesId) => ({ type: 'creature' as const, speciesId }));
    const events = players.give(row, { type: 'sys.grant', grants, reason: 'test' });
    players.apply(row, { type: 'creature.team', uids: [] });
    await players.save(t, row);
    return events.flatMap((e) => (e.type === 'creature.joined' ? [e.creature.uid] : []));
  });
}

/** What could have happened to a Brumigo on a walk: a level, a colour, a Glow-Up. */
export async function change(world: World, phone: Phone, uid: string, what: Partial<Creature>): Promise<void> {
  const { base, players } = world.services;
  await base.db.tx(async (t) => {
    const row = await players.lockOne(t, phone.id);
    Object.assign(row.state.creatures[uid]!, what);
    row.changed = true;
    await players.save(t, row);
  });
}

export const creaturesOf = async (phone: Phone): Promise<Record<string, Creature>> =>
  (await phone.ok('GET /v1/player')).state.creatures;

export const allow = (grownUp: Phone, player: Phone, trading: SafetySettings['trading']) =>
  grownUp.ok('PUT /v1/family/players/:id/safety', { params: { id: player.id }, body: { trading } });

/** Two families whose children are friends and may trade with each other. */
export async function neighbours(world: World) {
  const [one, two] = [await family(world), await family(world)];
  await befriend(world, one.kid, two.kid);
  for (const { parent, kid } of [one, two]) await allow(parent, kid, 'approved');
  return { one, two };
}

// ---------------------------------------------------------------- the steps

export const offer = (me: Phone, other: Phone, giveUid: string, more: { wants?: string } = {}) =>
  me.call('POST /v1/trades', { body: { to: other.id, giveUid, ...more } });
export const answer = (me: Phone, id: string, giveUid: string): Promise<Answer<TradeInfo>> =>
  me.call('POST /v1/trades/:id/answer', { params: { id }, body: { giveUid } });
export const nod = (me: Phone, id: string, getUid: string): Promise<Answer<TradeInfo>> =>
  me.call('POST /v1/trades/:id/confirm', { params: { id }, body: { getUid } });
export const leave = (me: Phone, id: string) => me.call('DELETE /v1/trades/:id', { params: { id } });

/** Like `call`, for a step that has to work. */
export async function good<T>(step: Promise<Answer<T>>): Promise<T> {
  const { status, body } = await step;
  if (status !== 200) throw new Error(`${status} ${JSON.stringify(body)}`);
  return body;
}

export interface Shown {
  id: string;
  /** Lies there for `from`. */
  give: string;
  /** Lies there for `to`. */
  get: string;
}
/** Both have shown somebody, and nobody has nodded yet. */
export async function shown(world: World, from: Phone, to: Phone): Promise<Shown> {
  const [[give], [get]] = [await guests(world, from, 'soxolo'), await guests(world, to, 'fortling')];
  const { id } = await good(offer(from, to, give!));
  await good(answer(to, id, get!));
  return { id, give: give!, get: get! };
}
/** Both have nodded. Without a child both have moved now, otherwise the grown-ups are asked. */
export async function nodded(world: World, from: Phone, to: Phone): Promise<Shown> {
  const table = await shown(world, from, to);
  await good(nod(to, table.id, table.give));
  await good(nod(from, table.id, table.get));
  return table;
}

/** What everybody at the table sees. It has to be the same. */
export async function seen(id: string, ...phones: Phone[]): Promise<TradeInfo> {
  const views = await Promise.all(
    phones.map(async (phone) => (await phone.ok('GET /v1/trades')).find((trade) => trade.id === id)),
  );
  const [first, ...others] = views.map((view) => JSON.stringify(view));
  if (!first || others.some((other) => other !== first)) throw new Error(`Not the same: ${first} and ${others.join()}`);
  return views[0]!;
}

export const statusOf = async (id: string, ...phones: Phone[]): Promise<TradeInfo['status']> =>
  (await seen(id, ...phones)).status;

/** Where the two are now. Both have moved or both are at home: everything between is a mistake. */
export async function whereAre({ give, get }: Shown, from: Phone, to: Phone): Promise<'moved' | 'at home'> {
  const [one, two] = [give in (await creaturesOf(from)), get in (await creaturesOf(to))];
  if (one !== two) throw new Error(`Only ${one ? get : give} has moved`);
  return one ? 'at home' : 'moved';
}

/** Everybody who lives with these players, as a child would describe them. Trades move them about, and nothing else. */
export async function census(world: World, ...phones: Phone[]): Promise<string[]> {
  const rows = await world.db.query<{ creatures: Record<string, Creature> }>(
    "SELECT state -> 'creatures' AS creatures FROM players WHERE id = ANY($1::UUID[])",
    [phones.map((phone) => phone.id)],
  );
  const all = rows.flatMap(({ creatures }) => Object.entries(creatures));
  if (new Set(all.map(([uid]) => uid)).size !== all.length) throw new Error('Somebody is there twice');
  return all.map(([, c]) => `${c.speciesId}, ${c.size}, ${c.prismatic ? 'shimmering' : 'plain'}`).sort();
}
