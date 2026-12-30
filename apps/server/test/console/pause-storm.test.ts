/**
 * A stranger in an account does everything at once, at the moment in which somebody of the team pauses the whole family:
 * logs in, makes codes, comes in with them, adds a child, ends friendships, logs out others. Whatever comes first,
 * afterwards nobody is inside, no code is left and nobody in the family plays. On a real PostgreSQL they overlap:
 *
 *   ROUNDS=60 TEST_DATABASE_URL=... npx vitest run --project server console/pause-storm
 */
import { afterAll, beforeAll, expect, it } from 'vitest';
import { befriend, confirmAddress, end } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { colleague } from '../support/staff.ts';
import { watchCircles } from '../support/waiting.ts';
import type { World } from '../support/world.ts';
import { child, startWorld } from '../support/world.ts';

const ROUNDS = Number(process.env['ROUNDS'] ?? (process.env['TEST_DATABASE_URL'] ? 12 : 3));

let world: World;
let team: Colleague[];
beforeAll(async () => {
  world = await startWorld();
  team = [await colleague(world, 'support'), await colleague(world, 'support')];
});
afterAll(() => world?.close());

const logIn = async (who: Phone): Promise<unknown> => {
  const phone = world.phone();
  const body = { email: who.email, password: who.password, deviceId: phone.deviceId, work: await phone.work() };
  return phone.call('POST /v1/auth/login', { body });
};
const pairUp = (code: string): Promise<unknown> => {
  const phone = world.phone();
  return phone.call('POST /v1/auth/pair', { body: { code, deviceId: phone.deviceId } });
};
/** Most of them come too late, and that is the point. */
const never = (): undefined => undefined;

async function rush(): Promise<void> {
  const [parent, stranger] = [await world.parent(), await world.parent()];
  await confirmAddress(world, parent);
  await confirmAddress(world, stranger);
  const kid = await world.kid(parent);
  await befriend(world, parent, stranger);
  const { familyId } = await world.services.players.read(world.db, parent.id);
  const invitation = await parent.invite();
  const { code } = await parent.ok('POST /v1/family/players/:id/pair-code', { params: { id: kid.id } });
  world.mails.length = 0;

  const pause = ({ phone }: Colleague) =>
    phone.ok('POST /admin/api/players/:id/suspend-family', {
      params: { id: kid.id },
      body: { suspended: true, reason: 'A stranger is in here', why: 'takenOver' },
    });
  const [one, two] = await Promise.all([
    pause(team[0]!),
    pause(team[1]!),
    logIn(parent),
    logIn(parent),
    pairUp(code),
    world.parent({ familyCode: invitation }).catch(never),
    parent.invite().catch(never),
    parent.call('POST /v1/family/players/:id/pair-code', { params: { id: kid.id } }),
    parent.call('POST /v1/family/kids', { body: child() }),
    end(parent, stranger),
    parent.call('GET /v1/account/export'),
    parent.call('DELETE /v1/account', { body: { password: parent.password } }),
  ]);
  await world.settled();

  const inside = await world.db.query(
    'SELECT 1 FROM sessions s JOIN players p ON p.id = s.player_id WHERE p.family_id = $1',
    [familyId],
  );
  expect(inside).toHaveLength(0);
  expect(await world.db.query('SELECT 1 FROM pair_codes WHERE family_id = $1', [familyId])).toHaveLength(0);
  expect(await world.db.query('SELECT 1 FROM players WHERE family_id = $1 AND NOT suspended', [familyId])).toEqual([]);
  expect(await logIn(parent)).toMatchObject({ status: 401, error: 'credentials' });
  // two colleagues, one letter
  expect([one.letters, two.letters].sort()).toEqual([0, 1]);
  expect(world.mails.filter(({ to, text }) => to === parent.email && text.includes('somebody else'))).toHaveLength(1);
}

it('nobody is left inside, whatever a stranger does at that moment', { timeout: 120_000 }, async () => {
  const circles = watchCircles(world.db);
  for (let round = 0; round < ROUNDS; round++) await rush();
  // Whoever waits in a circle is thrown out after a second and begins again, four times at most. With enough log-ins a
  // stranger could have kept a pause out like that
  expect(circles()).toBe(0);
});
