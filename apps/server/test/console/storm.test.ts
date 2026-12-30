/**
 * A whole team does everything at once and at random: signs in and out, changes each other, saves passwords, links
 * apps. Whatever comes first, at the end every account is exactly what the log says, nobody who is switched off is still
 * in, nor anybody who came before the app was linked, an owner is left, and no two requests have waited for each other.
 * On a real PostgreSQL they overlap:
 *
 *   ROUNDS=300 SEED=7 TEST_DATABASE_URL=... npx vitest run --project server console/storm
 */
import { ADMIN_ROLES, MINUTE, Rng } from '@game/core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { codeNow, colleague, use } from '../support/staff.ts';
import { watchCircles } from '../support/waiting.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import type { Change } from './support.ts';
import { change, signIn } from './support.ts';

const ROUNDS = Number(process.env['ROUNDS'] ?? 25);
const SEED = Number(process.env['SEED'] ?? 20270310);
const AT_ONCE = 12;

interface Person extends Colleague {
  /** Computers where this person is signed in, as far as the person knows. */
  desks: Phone[];
  /** How many own passwords there were. */
  words: number;
}

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

it('leaves every account as the log says after a storm of requests', async () => {
  const rng = new Rng(SEED);
  const pick = <T>(list: readonly T[]): T => list[rng.int(0, list.length - 1)]!;
  const people: Person[] = [];
  for (const role of ['owner', 'owner', 'owner', 'editor', 'support', 'viewer'] as const) {
    const person = await colleague(world, role);
    people.push({ ...person, desks: [person.phone], words: 0 });
  }

  const circles = watchCircles(world.db);
  const heard = new Map<string, number>();
  const note = <A extends { status: number; error?: string | undefined }>(what: string, answer: A): A => {
    const key = `${what} ${answer.error ?? answer.status}`;
    heard.set(key, (heard.get(key) ?? 0) + 1);
    expect([200, 401, 403, 409], key).toContain(answer.status);
    return answer;
  };
  const enter = async (me: Person): Promise<void> => {
    const desk = world.phone();
    const answer = note('login', await signIn(desk, me.email, me.password, codeNow(world, me.secret)));
    if (answer.status === 200) me.desks.push(use(desk, answer.body));
  };
  const changes = (): Change =>
    pick<Change>([
      { role: pick(ADMIN_ROLES) },
      { role: 'owner', disabled: false },
      { disabled: true },
      { disabled: false },
      { newPassword: true },
      { resetOtp: true },
    ]);
  const step = async (): Promise<void> => {
    const [me, other] = [pick(people), pick(people)];
    const desk: Phone | undefined = me.desks[rng.int(0, me.desks.length)];
    const what = rng.int(0, 15);
    const at = <A extends { status: number; error?: string | undefined }>(what: string, answer: A): A => {
      if (answer.error === 'session') me.desks = me.desks.filter((d) => d !== desk);
      return note(what, answer);
    };
    if (!desk || what < 3) await enter(me);
    else if (what < 4) {
      at('logout', await desk.call('POST /admin/api/logout'));
      me.desks = me.desks.filter((d) => d !== desk);
    } else if (what < 6) {
      const next = `long words ${++me.words}`;
      const answer = await desk.call('POST /admin/api/password', { body: { current: me.password, next } });
      if (at('password', answer).status === 200) me.password = next;
    } else if (what < 8) {
      const setup = at('new app', await desk.call('POST /admin/api/otp/setup'));
      if (setup.status !== 200) return;
      const { secret } = setup.body;
      const body = { otp: codeNow(world, secret), password: me.password };
      if (at('app', await desk.call('POST /admin/api/otp/confirm', { body })).status === 200) me.secret = secret;
    } else if (what < 15) {
      const { body, status } = at('change', await change({ ...me, phone: desk }, other.id, changes()));
      if (status === 200 && body.oneTimePassword) other.password = body.oneTimePassword;
    } else {
      // from outside, with the command: the only way to help an owner whom nobody else can help
      other.password = (await world.services.staff.add({ email: other.email, role: 'owner' }, 'storm')).oneTimePassword;
    }
  };
  for (let round = 0; round < ROUNDS; round++) {
    world.clock.advance(MINUTE);
    await Promise.all(Array.from({ length: AT_ONCE }, step));
  }
  await world.settled();
  expect(circles()).toBe(0);

  // the log, read from the beginning, tells what every account is now
  const lines = await world.db.query<{
    who: string | null;
    action: string;
    target: string | null;
    detail: Change | null;
  }>('SELECT staff_id AS who, action, target, detail FROM audit ORDER BY id');
  const told = new Map<string, { role?: string; disabled: boolean; must_change: boolean; linked: boolean }>();
  for (const { who, action, target, detail } of lines) {
    const id = (action.startsWith('staff.') ? target : who)!;
    const now = told.get(id) ?? { disabled: false, must_change: true, linked: false };
    if (detail?.role) now.role = detail.role;
    if (detail?.disabled !== undefined) now.disabled = detail.disabled;
    if (detail?.newPassword) now.must_change = true;
    if (detail?.resetOtp) now.linked = false;
    if (action === 'password.changed') now.must_change = false;
    if (action === 'otp.linked') now.linked = true;
    told.set(id, now);
  }
  const team = await world.db.query<{ id: string; role: string; disabled: boolean; sessions: number; older: number }>(
    `SELECT id, role, disabled, must_change, otp_enc IS NOT NULL AS linked,
       (SELECT count(*) FROM staff_sessions s WHERE s.staff_id = p.id) AS sessions,
       (SELECT count(*) FROM staff_sessions s WHERE s.staff_id = p.id AND s.created_at <
         (SELECT max(at) FROM audit WHERE staff_id = p.id AND action = 'otp.linked')) AS older
     FROM staff p`,
  );
  for (const { id, sessions, older, ...row } of team) {
    expect(row, id).toEqual(told.get(id));
    expect(sessions).toBeLessThanOrEqual(row.disabled ? 0 : 5);
    // the one that has linked the app
    expect(older, id).toBeLessThanOrEqual(1);
  }
  expect(team.filter(({ role, disabled }) => role === 'owner' && !disabled).length).toBeGreaterThan(0);

  // it was a storm: each of these has worked, and many others came too late
  const answers = [...heard.keys()];
  for (const what of ['login', 'password', 'app', 'change']) expect(answers).toContain(`${what} 200`);
  expect(answers.filter((answer) => !answer.endsWith(' 200')).length).toBeGreaterThan(3);
});
