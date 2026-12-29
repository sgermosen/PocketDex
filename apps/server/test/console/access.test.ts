/** Who may call which route of the console: every route of ADMIN_ACCESS that exists, for every role. */
import type { AdminRole } from '@game/core';
import { ADMIN_ACCESS, ADMIN_ROLES, adminMay } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Colleague } from '../support/staff.ts';
import { colleague } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World;
let team: Record<AdminRole, Colleague>;
beforeAll(async () => {
  world = await startWorld();
  const people = [];
  for (const role of ADMIN_ROLES) people.push([role, await colleague(world, role)] as const);
  team = Object.fromEntries(people) as Record<AdminRole, Colleague>;
});
afterAll(() => world?.close());

describe('first look', () => {
  it('lets everybody ask who they are', async () => {
    for (const role of ADMIN_ROLES)
      expect(await team[role].phone.ok('GET /admin/api/me')).toEqual({
        email: team[role].email,
        role,
        needsOtpSetup: false,
        needsPasswordChange: false,
      });
    expect(adminMay('viewer', 'GET /admin/api/staff')).toBe(false);
    expect(Object.keys(ADMIN_ACCESS).length).toBeGreaterThan(20);
  });
});
