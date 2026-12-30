/** The log that remembers who did what: complete, readable, unchangeable, and without anything secret. */
import type { AuditRow } from '@game/core';
import { describe, expect, it } from 'vitest';
import { codeNow, colleague, invited } from '../support/staff.ts';
import { change, invite, log, office, signIn } from './support.ts';

describe('the audit log', () => {
  it('comes in pages of 25, newest first, and never twice', () =>
    office(async (world) => {
      const { audit, base } = world.services;
      const boss = await colleague(world, 'owner');
      for (let i = 0; i < 60; i++) await audit.write(base.db, { name: 'a test' }, 'config', undefined, { version: i });
      const seen: AuditRow[] = [];
      let cursor: string | undefined;
      const sizes: number[] = [];
      do {
        const page = await boss.phone.ok('GET /admin/api/audit', { query: cursor ? { cursor } : {} });
        sizes.push(page.rows.length);
        seen.push(...page.rows);
        // somebody goes on working while the page is read
        await audit.write(base.db, { staff: boss.id }, 'config');
        cursor = page.next;
      } while (cursor);
      // creating the account, the first log-in, the password, the app, and the sixty
      expect(sizes).toEqual([25, 25, 14]);
      expect(new Set(seen.map((line) => line.id)).size).toBe(64);
      expect(seen.map((line) => Number(line.id))).toEqual(seen.map((line) => Number(line.id)).sort((a, b) => b - a));
      expect(seen[0]).toEqual({
        id: expect.any(String),
        at: world.clock.now(),
        actor: 'a test',
        action: 'config',
        detail: { version: 59 },
      });
      expect(await boss.phone.ok('GET /admin/api/audit', { query: { cursor: '0' } })).toEqual({ rows: [] });
      for (const bad of ['x', '-1', '1e3', '9'.repeat(16), ''])
        expect(await boss.phone.send('GET', `/admin/api/audit?cursor=${bad}`), bad).toMatchObject({ status: 400 });
    }));

  it('puts addresses in while it is read, also for who has asked, and keeps ids of its own', () =>
    office(async (world) => {
      const { audit, base } = world.services;
      const [boss, mia] = [await colleague(world, 'owner'), await colleague(world, 'viewer')];
      await audit.write(base.db, { staff: boss.id }, 'grant.approve', 'somebody', { requestedBy: mia.id, stars: 5 });
      await audit.write(base.db, { staff: boss.id }, 'grant.approve', 'somebody', { requestedBy: 'nobody at all' });
      const [strange, line] = await log(world, boss);
      expect(line).toMatchObject({ actor: boss.email, detail: { requestedBy: mia.email, stars: 5 } });
      expect(strange).toMatchObject({ detail: { requestedBy: 'nobody at all' } });
      const text = JSON.stringify(await world.db.query('SELECT * FROM audit'));
      expect(text).toContain(mia.id);
      expect(text).not.toContain('@');
    }));

  it('cannot be changed, not even by the server', () =>
    office(async (world) => {
      await colleague(world, 'owner');
      for (const sql of ["UPDATE audit SET action = 'x'", 'DELETE FROM audit', 'TRUNCATE audit'])
        await expect(world.db.query(sql)).rejects.toThrow('append-only');
      await expect(
        world.db.query("INSERT INTO audit (at, action, target) VALUES (1, 'config', 'x')"),
        'a line without somebody',
      ).rejects.toThrow();
    }));

  it('never holds an address, a password, a code or a secret, and the log of the server does not either', () =>
    office(async (world) => {
      const [boss, mia] = [await colleague(world, 'owner'), await colleague(world, 'viewer')];
      const typed = 'my secret pet name';
      await signIn(world.phone(), typed.replaceAll(' ', '.') + '@example.com', typed, '918273');
      await signIn(world.phone(), mia.email, typed, '918273');
      await signIn(world.phone(), mia.email, mia.password, '918273');
      const { secret, uri } = await mia.phone.ok('POST /admin/api/otp/setup');
      const otp = codeNow(world, secret);
      const { recoveryCodes } = await mia.phone.ok('POST /admin/api/otp/confirm', {
        body: { otp, password: mia.password },
      });
      const { oneTimePassword } = (await change(boss, mia.id, { newPassword: true })).body;
      await invite(boss, 'somebody@example.com');
      await boss.phone.ok('GET /admin/api/staff');
      await log(world, boss);
      const audit = JSON.stringify(await world.db.query('SELECT * FROM audit'));
      const server = world.log.join('\n');
      expect(audit.length).toBeGreaterThan(500);
      expect(server.length).toBeGreaterThan(500);
      const never = [
        ...[boss, mia].flatMap((p) => [p.email, p.password, p.secret, p.phone.session!.token, p.phone.session!.secret]),
        ...recoveryCodes,
        ...recoveryCodes.map((code) => code.replace('-', '')),
        ...[typed, typed.replaceAll(' ', '.'), 'somebody@example.com', secret, uri, oneTimePassword!, '918273'],
      ];
      for (const word of never) {
        expect(audit, word).not.toContain(word);
        expect(server, word).not.toContain(word);
      }
      expect(audit).not.toContain('@');
      // six digits can stand in a time by chance, so only whole words count
      expect(audit).not.toMatch(new RegExp(`\\b${otp}\\b`));
      // and nothing that opens a door can be read in the tables
      const tables = JSON.stringify([
        await world.db.query('SELECT * FROM staff'),
        await world.db.query('SELECT * FROM staff_sessions'),
      ]);
      for (const word of never) expect(tables, word).not.toContain(word);
    }));

  it('keeps its line when the change is refused at the last moment: there is none', () =>
    office(async (world) => {
      const boss = await colleague(world, 'owner');
      const before = (await log(world, boss)).length;
      await change(boss, boss.id, { role: 'viewer' });
      await invite(boss, boss.email);
      expect(await log(world, boss)).toHaveLength(before);
    }));

  it('goes on when somebody has left the team', () =>
    office(async (world) => {
      const [boss, mia] = [await colleague(world, 'owner'), await colleague(world, 'viewer')];
      const person = await invited(world, 'viewer');
      const lines = await log(world, boss);
      expect(lines.filter((line) => line.actor === mia.email)).toHaveLength(3);
      expect(lines[0]).toMatchObject({ actor: 'test', action: 'staff.create' });
      expect(JSON.stringify(lines)).not.toContain(person.email);
    }));
});
