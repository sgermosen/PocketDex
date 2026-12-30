import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { OldApp } from '../../apps/server/test/old-apps/today.ts';
import { appOfToday } from '../../apps/server/test/old-apps/today.ts';
import { freeze, isFrozen, list } from '../old-apps.ts';

const JANUARY = Date.UTC(2027, 0, 15);
const app = (version: string, now = JANUARY): OldApp => appOfToday(version, now);
/** The app of today after somebody has changed what it says. */
const other = (version: string, now = JANUARY): OldApp => ({
  ...app(version, now),
  messages: [{ t: 'wave' }],
});

let folder: string;
beforeEach(() => void (folder = mkdtempSync(join(tmpdir(), 'old-apps-'))));
afterEach(() => rmSync(folder, { recursive: true }));

it('a version is written down once, and doing it twice is no harm', () => {
  expect(isFrozen(app('1.0.0'), folder)).toMatchObject({ ok: false });
  expect(freeze(app('1.0.0'), folder).ok).toBe(true);
  const text = readFileSync(join(folder, '1.0.0.json'), 'utf8');

  const later = app('1.0.0', JANUARY + 3 * 86_400_000);
  expect(freeze(later, folder)).toEqual({ ok: true, lines: ['1.0.0 was written down on 2027-01-15.'] });
  expect(isFrozen(later, folder).ok).toBe(true);
  expect(readFileSync(join(folder, '1.0.0.json'), 'utf8')).toBe(text);
});

it('what people have is never written over: a changed app needs a higher number', () => {
  freeze(app('1.0.0'), folder);
  const text = readFileSync(join(folder, '1.0.0.json'), 'utf8');
  for (const answer of [freeze(other('1.0.0'), folder), isFrozen(other('1.0.0'), folder)]) {
    expect(answer.ok).toBe(false);
    expect(answer.lines.join()).toContain('Do people have 1.0.0? Then raise "version" in apps/mobile/package.json');
  }
  expect(readFileSync(join(folder, '1.0.0.json'), 'utf8')).toBe(text);

  expect(freeze(other('1.1.0'), folder).ok).toBe(true);
  expect(isFrozen(other('1.1.0'), folder).ok).toBe(true);
});

it('refuses a number that the stores would refuse', () => {
  freeze(app('1.10.0'), folder);
  expect(freeze(app('1.9.0'), folder)).toMatchObject({ ok: false });
  for (const wrong of ['1.0', '1.0.0-beta', '', '../1.0.0'])
    expect(freeze(app(wrong), folder), wrong).toMatchObject({ ok: false });
  expect(readdirSync(folder)).toEqual(['1.10.0.json']);
});

it('says which files may go: 90 days after the next version, never the newest one', () => {
  expect(list(JANUARY, folder).lines.join()).toContain('No version is written down yet');
  const write = (version: string, frozen: string) =>
    writeFileSync(join(folder, `${version}.json`), JSON.stringify({ ...app(version), frozen }));
  write('1.9.0', '2027-01-15');
  write('1.10.0', '2027-02-01');
  write('2.0.0', '2027-04-20');
  const may = (day: string) =>
    list(Date.parse(day), folder)
      .lines.filter((line) => line.includes('may go'))
      .map((line) => line.split(' ')[0]);
  expect(may('2027-05-01')).toEqual([]);
  expect(may('2027-05-03')).toEqual(['1.9.0']);
  expect(may('2030-01-01')).toEqual(['1.9.0', '1.10.0']);
});
