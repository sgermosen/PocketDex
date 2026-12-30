/** People of the operations console, each with an own computer, a password and an authenticator app. */
import { randomBytes } from 'node:crypto';
import type { AdminRole, AdminSession } from '@game/core';
import { otpAt, otpStep } from '../../src/lib/codes.ts';
import type { Phone } from './phone.ts';
import type { World } from './world.ts';

export interface Colleague {
  /** The computer. It signs with the session of the console, so everything about a request can be forged. */
  phone: Phone;
  id: string;
  email: string;
  password: string;
  /** Secret of the authenticator app. */
  secret: string;
  /** The next code of the app. Moves the clock by 30 seconds first, because each code works once. */
  code(): string;
}

/** The console has other sessions than the app, but both sign in the same way. */
export function use(phone: Phone, { token, secret, expiresAt }: AdminSession): Phone {
  phone.session = { token, secret, expiresAt, playerId: '', role: 'adult' };
  return phone;
}

/** Somebody with a one-time password who has never been here. */
export async function invited(world: World, role: AdminRole): Promise<{ id: string; email: string; password: string }> {
  const { base, staff } = world.services;
  const email = `${role}-${randomBytes(5).toString('hex')}@example.com`;
  const { oneTimePassword } = await staff.add({ email, role }, 'test');
  const [row] = await world.db.query<{ id: string }>('SELECT id FROM staff WHERE email_hash = $1', [
    base.lookup.hash('staff', email),
  ]);
  return { id: row!.id, email, password: oneTimePassword };
}

export const codeNow = (world: World, secret: string): string => otpAt(secret, otpStep(world.clock.now()));

/** Somebody who has done all first steps and is signed in. */
export async function colleague(world: World, role: AdminRole): Promise<Colleague> {
  const { id, email, password: current } = await invited(world, role);
  const password = `desk ${randomBytes(6).toString('hex')}`;
  const phone = world.phone();
  use(phone, await phone.ok('POST /admin/api/login', { body: { email, password: current } }));
  await phone.ok('POST /admin/api/password', { body: { current, next: password } });
  const { secret } = await phone.ok('POST /admin/api/otp/setup');
  await phone.ok('POST /admin/api/otp/confirm', { body: { otp: codeNow(world, secret) } });
  return {
    phone,
    id,
    email,
    password,
    secret,
    code() {
      world.clock.advance(30_000);
      return codeNow(world, secret);
    },
  };
}
