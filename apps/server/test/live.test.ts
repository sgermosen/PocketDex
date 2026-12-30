/** Changes to the running game: checked, versioned, and known to every process within a moment. */
import type { LiveConfig } from '@game/core';
import { DEFAULT_LIVE } from '@game/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.ts';
import type { World } from './support/world.ts';
import { startWorld } from './support/world.ts';

let world: World;
afterEach(() => world?.close());

const doubled = (live: LiveConfig, xp: number): LiveConfig => ({ ...live, multipliers: { ...live.multipliers, xp } });

describe('the live configuration', () => {
  it('starts with the shipped game and keeps every version', async () => {
    world = await startWorld();
    const { live } = world.services;
    expect(live.config).toEqual(DEFAULT_LIVE);
    expect(await live.save(doubled(live.config, 2), 'editor@example.com')).toMatchObject({
      version: 1,
      multipliers: { xp: 2 },
    });
    await live.save(doubled(live.config, 1.5), 'editor@example.com');
    expect(live.version).toBe(2);
    expect(
      await world.db.query(
        "SELECT version, config -> 'multipliers' ->> 'xp' AS xp, saved_by FROM live_config ORDER BY version",
      ),
    ).toEqual([
      { version: 1, xp: '2', saved_by: 'editor@example.com' },
      { version: 2, xp: '1.5', saved_by: 'editor@example.com' },
    ]);
  });

  it('notices when two editors work at the same time', async () => {
    world = await startWorld();
    const { live } = world.services;
    const old = live.config;
    const both = await Promise.allSettled([
      live.save(doubled(old, 2), 'a@example.com'),
      live.save(doubled(old, 3), 'b@example.com'),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    await expect(live.save(doubled(old, 4), 'c@example.com')).rejects.toMatchObject({ code: 'conflict', status: 409 });
    expect(live.version).toBe(1);
  });

  it('refuses content that would break the game', async () => {
    world = await startWorld();
    const { live } = world.services;
    const [offer] = live.content.offers;
    const broken: LiveConfig = {
      ...live.config,
      offers: { ...live.config.offers, [offer!.id]: { grants: [{ type: 'item', id: 'no-such-thing', qty: 1 }] } },
    } as LiveConfig;
    expect(live.check(broken).some((p) => p.level === 'error')).toBe(true);
    await expect(live.save(broken, 'editor@example.com')).rejects.toMatchObject({
      code: 'invalid',
      extra: { problems: expect.any(Array) },
    });
    expect(live.version).toBe(0);
  });

  it('asks before phones stop saving, and only when that is new', async () => {
    world = await startWorld();
    const { live } = world.services;
    const old = { ...live.config, apps: { ios: { newest: '1.3.0', oldest: '1.2.0' } } };
    expect(live.check(old)).toEqual([
      { level: 'warning', where: 'oldest version for iPhone and iPad', message: expect.stringContaining('1.2.0') },
    ]);
    // a question is no refusal
    const saved = await live.save(old, 'editor@example.com');
    expect(live.check(doubled(saved, 2))).toEqual([]);
  });

  it('reaches the other processes of this server', async () => {
    world = await startWorld();
    const process = () =>
      buildApp(world.config, {
        db: world.db,
        adapters: { integrity: {}, stores: [], atlas: {}, mailer: {} } as never,
        logStream: { write: () => {} },
      });
    const other = await process();
    try {
      await other.ready();
      await world.services.live.save(doubled(DEFAULT_LIVE, 2), 'editor@example.com');
      await vi.waitFor(() => expect(other.services.live.version).toBe(1));
      expect(other.services.live.config.multipliers.xp).toBe(2);
      // a process that starts later reads it from the table
      const third = await process();
      await third.ready();
      expect(third.services.live.version).toBe(1);
      await third.close();
    } finally {
      await other.close();
    }
  });
});
