/** Families who know each other, and things to give away. */
import type { FriendInfo, Grant } from '@game/core';
import type { Notice } from '../../src/services/notices.ts';
import type { Answer, Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';

/** Puts something into the bag of a player, booked like everything else. */
export async function hand(world: World, phone: Phone, grants: Grant[]): Promise<void> {
  const { base, players } = world.services;
  await base.db.tx(async (t) => {
    const row = await players.lockOne(t, phone.id);
    players.give(row, { type: 'sys.grant', grants, reason: 'test' });
    await players.save(t, row);
  });
}

export const codeOf = async (phone: Phone): Promise<string> => (await phone.ok('GET /v1/me')).friendCode;

export const ask = async (from: Phone, to: Phone): Promise<Answer<FriendInfo>> =>
  from.call('POST /v1/friends', { body: { code: await codeOf(to) } });
export const accept = (me: Phone, other: Phone): Promise<Answer<FriendInfo>> =>
  me.call('POST /v1/friends/:id/accept', { params: { id: other.id } });
export const end = (me: Phone, other: Phone, query: Record<string, string> = {}) =>
  me.call('DELETE /v1/friends/:id', { params: { id: other.id }, query });

/** What `me` sees of `other`, or null. */
export async function seenBy(me: Phone, other: Phone): Promise<FriendInfo['status'] | null> {
  return (await me.ok('GET /v1/friends')).find((f) => f.playerId === other.id)?.status ?? null;
}

/** A grown-up of this child answers everything that is open. For a grown-up there is never anything to do. */
export async function sign(world: World, kid: Phone, yes = true): Promise<void> {
  const questions = await world.db.query<{ id: string; familyId: string; playerId: string }>(
    `SELECT q.id, q.family_id AS "familyId",
       (SELECT id FROM players WHERE family_id = q.family_id AND role = 'adult' ORDER BY created_at, id LIMIT 1) AS "playerId"
     FROM approvals q WHERE q.kid_id = $1 AND q.answered_at IS NULL ORDER BY q.created_at`,
    [kid.id],
  );
  for (const { id, ...grownUp } of questions) await world.services.approvals.answer(grownUp, id, yes);
}

/** The whole way to a friendship between two families. */
export async function befriend(world: World, a: Phone, b: Phone): Promise<void> {
  const asked = await ask(a, b);
  if (asked.error) throw new Error(`These two cannot become friends: ${asked.error}`);
  await sign(world, a);
  await b.ok('POST /v1/friends/:id/accept', { params: { id: a.id } });
  await sign(world, b);
}

/** A grown-up who has opened the link in the first mail. */
export async function confirmAddress(world: World, parent: Phone): Promise<void> {
  await world.settled();
  await world.phone().ok('POST /v1/auth/verify-email', { body: { token: world.token('verify', parent.email) } });
}

/** A grown-up with one child, each on an own phone. */
export async function family(world: World): Promise<{ parent: Phone; kid: Phone }> {
  const parent = await world.parent();
  return { parent, kid: await world.kid(parent) };
}

/** Everything that the phones are told while `work` runs. */
export async function noticesOf(world: World, work: () => Promise<unknown>): Promise<Notice[]> {
  const heard: Notice[] = [];
  const stop = world.services.notices.on((notice) => heard.push(notice));
  await work();
  // a real PostgreSQL delivers a moment after the commit
  if (world.db.kind === 'postgres') await new Promise((resolve) => setTimeout(resolve, 60));
  stop();
  return heard;
}
