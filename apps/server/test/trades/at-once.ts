/**
 * Several requests in the very same moment. A third transaction holds what all of them need until every one of them waits
 * for it, so all have begun before one of them has done anything. In memory one simply comes after the other.
 */
import { DAY } from '@game/core';
import type { Phone } from '../support/phone.ts';
import { whileChanging } from '../support/waiting.ts';
import type { World } from '../support/world.ts';
import type { Shown } from './support.ts';

export type Door = [sql: string, params: readonly unknown[]];
/** Where a step on a trade has to wait first. */
export const players = (...phones: Phone[]): Door => [
  'SELECT 1 FROM players WHERE id = ANY($1::UUID[]) ORDER BY id FOR UPDATE',
  [phones.map((phone) => phone.id)],
];
/** Where somebody has to wait who answers a question or deletes a child. */
export const familyOf = (phone: Phone): Door => [
  'SELECT 1 FROM families WHERE id = (SELECT family_id FROM players WHERE id = $1) FOR UPDATE',
  [phone.id],
];

/** All steps wait at this door until everybody is there. Every other time they come in the other order. */
export async function atOnce<T extends unknown[]>(
  world: World,
  round: number,
  door: Door,
  steps: { [K in keyof T]: () => Promise<T[K]> },
): Promise<T> {
  const results = [] as unknown as T;
  const order = steps.map((step, i) => async () => void (results[i] = await step()));
  if (round % 2) order.reverse();
  await whileChanging(world.db, door, () => Promise.all(order.map((step) => step())), order.length);
  return results;
}

/** Again and again with the same people, every round on a new day. */
export async function everyDay(
  world: World,
  rounds: number,
  phones: Phone[],
  play: (round: number) => Promise<void>,
): Promise<void> {
  for (let round = 0; round < rounds; round++) {
    // the first request of a day writes the day down, and a second one of the same phone would wait there
    for (const phone of phones) await phone.ok('GET /v1/me');
    await play(round);
    world.clock.advance(DAY);
  }
}

/** What a grown-up touches: the answer to the question about this child and this table. */
export async function reply(world: World, { id }: Pick<Shown, 'id'>, kid: Phone, grownUp: Phone, approve = true) {
  const [question] = await world.db.query<{ id: string }>(
    "SELECT id FROM approvals WHERE kind = 'trade' AND subject = $1 AND kid_id = $2",
    [id, kid.id],
  );
  return () => grownUp.call('POST /v1/approvals/:id', { params: { id: question!.id }, body: { approve } });
}
