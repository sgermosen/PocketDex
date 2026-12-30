/** What the tests of the console have in common. */
import type { AdminRole, AdminSession, AuditRow, RouteBody } from '@game/core';
import type { Answer, Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { use } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

/** A server with a team of its own, because the last owner of a team is special. */
export async function office<T>(run: (world: World) => Promise<T>, env: Record<string, string> = {}): Promise<T> {
  const world = await startWorld({ env });
  try {
    return await run(world);
  } finally {
    await world.settled();
    await world.close();
  }
}

export type Change = RouteBody<'PATCH /admin/api/staff/:id'>;
export const change = (who: Colleague, id: string, body: Change) =>
  who.phone.call('PATCH /admin/api/staff/:id', { params: { id }, body });
export const invite = (who: Colleague, email: string, role: AdminRole = 'viewer') =>
  who.phone.call('POST /admin/api/staff', { body: { email, role } });

export const signIn = (phone: Phone, email: string, password: string, otp?: string): Promise<Answer<AdminSession>> =>
  phone.call('POST /admin/api/login', { body: { email, password, ...(otp === undefined ? {} : { otp }) } });
/** A session lasts a working day at most, so whoever is still here tomorrow comes in again. */
export const signInAgain = async ({ phone, email, password, code }: Colleague): Promise<Phone> =>
  use(phone, (await signIn(phone, email, password, code())).body);
export const isIn = async (who: Colleague): Promise<boolean> =>
  (await who.phone.call('GET /admin/api/me')).status === 200;

/** Of answers to requests that were sent at the same moment: nobody knows which one is first. */
export const statuses = (answers: ReadonlyArray<Answer<unknown>>): number[] => answers.map((a) => a.status).sort();

/** The newest page of the audit log, as an owner sees it. */
export async function log(world: World, who: Colleague): Promise<AuditRow[]> {
  await world.settled();
  return (await who.phone.ok('GET /admin/api/audit')).rows;
}
