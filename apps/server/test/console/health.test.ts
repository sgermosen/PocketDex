/** The health page: whoever looks after the server sees at once that something stands still, and learns nothing about anybody. */
import { DAY, HOUR, MINUTE } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { Mail } from '../../src/adapters.ts';
import { colleague } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { office } from './support.ts';

/** What the page asks for, and one job of it. */
async function desk(world: World) {
  const { phone } = await colleague(world, 'viewer');
  const health = () => phone.ok('GET /admin/api/health');
  return { health, job: async (name: string) => (await health()).jobs.find((job) => job.name === name) };
}
const names = (jobs: ReadonlyArray<{ name: string }>): string[] => jobs.map((job) => job.name);

describe('the health page', () => {
  it('knows the version, the outsiders and every job', () =>
    office(async (world) => {
      const { health } = await desk(world);
      const { version, integrity, store } = world.config;
      const { jobs, uptimeS, ...rest } = await health();
      expect(rest).toEqual({
        ok: true,
        db: true,
        version,
        integrityMode: integrity.mode,
        storeProviders: store.providers,
      });
      expect(uptimeS).toBeGreaterThanOrEqual(0);
      expect(names(jobs)).toEqual(expect.arrayContaining(['deletions', 'mail', 'metrics', 'old', 'orders']));
      expect(names(jobs)).toEqual(names(jobs).sort());
      // it is there for a moment only, and nothing is wrong yet
      expect(jobs.filter((job) => !job.ok || job.lastRun !== undefined || job.detail)).toEqual([]);
      await world.services.jobs.runDue();
      const after = (await health()).jobs;
      expect(names(after)).toEqual(names(jobs));
      expect(after.filter((job) => !job.ok || job.lastRun !== world.clock.now() || !job.detail)).toEqual([]);
    }));

  it('says when no job has run since the server was started', () =>
    office(async (world) => {
      const { job } = await desk(world);
      world.clock.advance(15 * MINUTE);
      expect(await job('mail')).toEqual({ name: 'mail', ok: true });
      world.clock.advance(1);
      expect(await job('mail')).toEqual({ name: 'mail', ok: false, detail: 'Is late: should run every minute' });
      expect(await job('old')).toEqual({ name: 'old', ok: false, detail: 'Is late: should run every day' });
    }));

  it('says when a job has stopped, whatever it has said the last time', () =>
    office(async (world) => {
      const { health, job } = await desk(world);
      const { jobs } = world.services;
      await jobs.runDue();
      const lastRun = world.clock.now();
      // every ten minutes, and 15 more for a process that has died in the middle of it
      world.clock.advance(25 * MINUTE);
      expect(await job('metrics')).toMatchObject({ ok: true, lastRun });
      world.clock.advance(1);
      const late = { name: 'metrics', ok: false, lastRun, detail: 'Is late: should run every 10 minutes' };
      expect(await job('metrics')).toEqual(late);
      // what runs less often is still in time
      const { jobs: all } = await health();
      expect(all.find(({ name }) => name === 'old')).toMatchObject({ ok: true, lastRun });
      expect(all.find(({ name }) => name === 'seeds')).toMatchObject({ ok: true, lastRun });
      // another process is just doing it
      const lease = (until: number) =>
        world.db.query("UPDATE jobs SET lease_until = $1 WHERE name = 'metrics'", [until]);
      await lease(world.clock.now() + 1);
      expect(await job('metrics')).toMatchObject({ ok: true });
      await lease(world.clock.now());
      expect(await job('metrics')).toEqual(late);
      // an old mistake is no news either: that it has stopped is
      await world.db.query("UPDATE jobs SET last_ok = FALSE, detail = 'no luck' WHERE name = 'metrics'");
      expect(await job('metrics')).toEqual(late);
      await jobs.runDue();
      expect((await health()).jobs.filter(({ ok }) => !ok)).toEqual([]);
    }));

  it('forgets a job that this version does not know any more', () =>
    office(async (world) => {
      const { health } = await desk(world);
      await world.db.query(
        "INSERT INTO jobs (name, next_run, last_run, last_ok, detail) VALUES ('a job with an old name', 0, 1, FALSE, 'no luck')",
      );
      expect(names((await health()).jobs)).not.toContain('a job with an old name');
    }));

  it('says that letters are waiting while the mail server takes none, and to nobody for whom they are', async () => {
    const sent: Mail[] = [];
    let isDown = true;
    const world = await startWorld({
      adapters: {
        mailer: {
          async send(mail) {
            if (isDown) throw Object.assign(new Error(`550 no mailbox for ${mail.to}`), { code: 'EENVELOPE' });
            sent.push(mail);
          },
        },
      },
    });
    try {
      const { health, job } = await desk(world);
      const { base, jobs, outbox } = world.services;
      const write = (name: string) =>
        base.db.tx((t) => outbox.add(t, { to: `${name}@example.com`, subject: 'Hi', text: 'Hi', html: 'Hi' }));
      /** Time goes by, and the job runs after each step of it. */
      const wait = async (steps: number, minutes: number): Promise<void> => {
        for (let i = 0; i < steps; i++) {
          world.clock.advance(minutes * MINUTE);
          await jobs.runDue();
        }
      };
      await write('rose');
      await outbox.idle();
      await jobs.runDue();
      // one attempt is nothing special: many mail servers want to be asked twice
      expect(await job('mail')).toMatchObject({ ok: true, detail: 'mail queue looked through' });
      await wait(4, 5);
      await write('otto');
      await outbox.idle();
      await wait(2, 5);
      expect(await job('mail')).toMatchObject({ ok: true, detail: '2 mails are waiting, the oldest for 30 minutes' });
      await wait(1, 1);
      expect(await job('mail')).toEqual({
        name: 'mail',
        ok: false,
        lastRun: world.clock.now(),
        detail: '2 mails are waiting, the oldest for 31 minutes',
      });
      await wait(10, 10);
      expect(await job('mail')).toMatchObject({ ok: false, detail: '2 mails are waiting, the oldest for 2 hours' });
      expect(JSON.stringify(await health())).not.toMatch(/rose|otto|example\.com|550|mailbox/);
      expect(world.log.join('')).not.toMatch(/rose|otto|example\.com|550|mailbox/);
      isDown = false;
      await wait(1, 180);
      expect(sent.map((mail) => mail.to).sort()).toEqual(['otto@example.com', 'rose@example.com']);
      expect(await job('mail')).toMatchObject({ ok: true, detail: 'mail queue looked through' });
    } finally {
      await world.close();
    }
  });

  it('is finished with a letter that is given up after a day', async () => {
    const world = await startWorld({
      adapters: { mailer: { send: () => Promise.reject(new Error('no such mailbox')) } },
    });
    try {
      const { base, jobs, outbox } = world.services;
      await base.db.tx((t) => outbox.add(t, { to: 'rose@example.com', subject: 'Hi', text: 'Hi', html: 'Hi' }));
      await outbox.idle();
      for (let n = 0; n < DAY / (10 * MINUTE); n++) {
        world.clock.advance(10 * MINUTE);
        await outbox.flush();
      }
      expect(await outbox.waiting()).toEqual({ count: 0 });
      await jobs.runDue();
      expect(await (await desk(world)).job('mail')).toMatchObject({ ok: true });
    } finally {
      await world.close();
    }
  });

  it('still answers when the database does not, and says so', () =>
    office(async (world) => {
      const { phone } = await colleague(world, 'viewer');
      const { query } = world.db;
      // it goes away in the moment after somebody was let in
      world.db.query = async (sql, params) => {
        if (sql === 'SELECT 1') throw new Error('gone');
        return query(sql, params);
      };
      const answer = await phone.call('GET /admin/api/health').finally(() => {
        world.db.query = query;
      });
      expect(answer).toMatchObject({ status: 200, body: { ok: false, db: false, jobs: [] } });
      world.clock.advance(HOUR);
      expect((await phone.ok('GET /admin/api/health')).ok).toBe(true);
    }));
});
