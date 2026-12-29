/** What one account leaves for the next one: the measured state, the backlog and the journal. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { measure } from '../measure.mjs';
import { journal, table } from '../status.mjs';
import { change, free, gaps, mayBeTakenOver, parse, problems, readTasks, silentFor } from '../tasks.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const small = mkdtempSync(join(tmpdir(), 'handover-'));
afterAll(() => rmSync(small, { recursive: true, force: true }));
const put = (file: string, text: string) => {
  mkdirSync(dirname(join(small, file)), { recursive: true });
  writeFileSync(join(small, file), text);
};

const TASK = `---
id: T-101
title: Draw the well
phase: 1
tier: haiku
size: S
area: art
status: open
needs: []
files: [there.ts, later.ts (new)]
verify: npm test
---

## Goal
Water.

## Steps
1. Dig.

## Done when
- [ ] Wet
`;
const exists = (path: string) => path === 'there.ts' || path === 'docs/journal/2026-12-29-a.md';
const check = (...texts: string[]) =>
  problems(
    texts.map((text, i) => parse(`T-10${i + 1}-draw.md`, text)),
    exists,
  );

describe('a task', () => {
  it('is fine when everything is there', () => expect(check(TASK)).toEqual([]));

  it('that somebody has taken says who, since when and how far it is', () => {
    const taken = change(TASK, { status: 'taken' });
    expect(check(taken).join('\n')).toMatch(/does not name a page[\s\S]*not a time in UTC[\s\S]*Where it stands/);
    const signed = change(TASK, { status: 'taken', by: '2026-12-29-a', since: '2026-12-29 21:40' });
    expect(check(signed).join('\n')).toMatch(/Where it stands/);
    expect(check(`${signed}\n## Where it stands\nThe hole is dug, the rope is missing.\n`)).toEqual([]);
  });

  it('cannot be taken by somebody without a page in the journal', () => {
    const stranger = change(TASK, { status: 'taken', by: '2026-12-30-c', since: '2026-12-30 08:00' });
    expect(check(`${stranger}\n## Where it stands\nHalf.\n`).join()).toMatch(/no page in docs\/journal/);
  });

  it('forgets its owner when it is given back', () => {
    const taken = change(TASK, { status: 'taken', by: '2026-12-29-a', since: '2026-12-29 21:40' });
    expect(change(taken, { status: 'open', by: undefined, since: undefined })).toBe(TASK);
  });

  it('has a number of its own, although two accounts may have chosen the same one', () => {
    expect(check(TASK, TASK).join()).toMatch(/id is used twice/);
  });

  it('is free only when everything that it needs is done', () => {
    const [well, bucket] = [TASK, TASK.replace('T-101', 'T-102').replace('needs: []', 'needs: [T-101]')].map((text) =>
      parse('T-1.md', text),
    );
    expect([free(well, [well, bucket]), free(bucket, [well, bucket])]).toEqual([true, false]);
    expect(free(bucket, [{ ...well, status: 'done' }, bucket])).toBe(true);
  });

  it('shows how long nobody has said anything about it', () => {
    const now = Date.parse('2026-12-31T21:40:00Z');
    const task = { file: 'T-999-never-committed.md', since: '2026-12-29 21:40' };
    expect(silentFor(task, now)).toEqual({ hours: 48, text: '2 days' });
  });

  it('belongs to whoever takes it next when its owner was cut off two hours ago', () => {
    const task = { file: 'T-999-never-committed.md', since: '2026-12-29 21:40' };
    expect(mayBeTakenOver(task, Date.parse('2026-12-29T23:30:00Z'))).toBe(false);
    expect(mayBeTakenOver(task, Date.parse('2026-12-29T23:41:00Z'))).toBe(true);
  });

  it('is not silent while its files are changed, even if nobody writes into the task itself', () => {
    const task = { id: 'T-1', file: 'T-999-never-committed.md', since: '2026-01-01 00:00', files: ['AGENTS.md'] };
    const at = (tasks: never[]) => silentFor(task, Date.parse('2100-01-01T00:00:00Z'), tasks).hours;
    // the same file in another task proves nothing: the change may have been for that one
    expect(at([task] as never[])).toBeLessThan(at([task, { id: 'T-2', files: ['AGENTS.md'] }] as never[]));
  });
});

describe('the backlog and the code', () => {
  const rows = [{ id: 'screens', name: 'Screens', planned: 2, there: 1, plan: ['globe', 'album'], missing: ['album'] }];
  const task = (more: object) => ({ file: 'T-1.md', id: 'T-1', status: 'open', ...more });

  it('agree when every missing part has a task that is not finished', () => {
    expect(gaps([task({ parts: ['screens/album'] })], rows)).toEqual([]);
    expect(
      gaps([task({ parts: ['screens/globe'], status: 'done' }), task({ parts: ['screens/album'] })], rows),
    ).toEqual([]);
  });

  it('do not agree when something was forgotten, promised twice, misspelled or finished too early', () => {
    expect(gaps([task({})], rows).join()).toBe('screens/album is missing, and no task takes care of it');
    expect(gaps([task({ parts: ['screens/album'] }), task({ parts: ['screens/album'] })], rows).join()).toMatch(
      /promised by several tasks/,
    );
    expect(gaps([task({ parts: ['screens/albun', 'screens/album'] })], rows).join()).toMatch(/there is no part/);
    expect(gaps([task({ parts: ['screens/album'], status: 'done' })], rows).join()).toMatch(/is done, but/);
  });
});

describe('the measured state', () => {
  it('compares contracts with code, and comments do not count', () => {
    put(
      'apps/mobile/src/contracts/nav.ts',
      'export interface Screens {\n  // play\n  globe: undefined;\n  /** Old: attic: undefined; */\n  album: { realm?: string } | undefined;\n  gallery: undefined;\n}\n',
    );
    put('apps/mobile/src/features/index.ts', "import { screens as album } from './album/index.ts';\n");
    put(
      'apps/mobile/src/features/album/index.ts',
      "export const screens = {\n  album: { component: Album, presentation: 'full' },\n};\n",
    );
    put(
      'apps/mobile/src/features/globe/index.ts',
      "export const screens = {\n  globe: { component: Globe, presentation: 'full' },\n};\n",
    );
    put(
      'packages/core/src/routes.ts',
      "export interface ApiRoutes {\n  'GET /v1/me': { reply: Me };\n  'POST /v1/gifts': { reply: Ok };\n}\n",
    );
    put('apps/server/src/routes/me.ts', "// router.route('POST /v1/gifts', {})\nrouter.route('GET /v1/me', {});\n");
    put('packages/i18n/src/en/album.ts', "export const album = { title: 'Album' } as const;\n");
    put('packages/i18n/src/en/globe.ts', 'export const globe = {} as const;\n');

    const rows = Object.fromEntries(measure(small).map((r) => [r.id, r]));
    // the globe is written, but the app does not know it yet
    expect(rows.screens).toMatchObject({ planned: 2, there: 1, missing: ['globe'] });
    expect(rows.routes).toMatchObject({ planned: 2, there: 1, missing: ['POST /v1/gifts'] });
    expect(rows.texts).toMatchObject({ planned: 2, there: 1, missing: ['globe'] });
  });

  it('finds the plan in the real files: nobody renamed a contract without telling this tool', () => {
    const rows = Object.fromEntries(measure().map((r) => [r.id, r.planned]));
    expect(rows).toMatchObject({ scenes: 8, room: 3, live: 1, creatures: 368 });
    expect(rows.screens).toBeGreaterThanOrEqual(37);
    expect(rows.routes).toBeGreaterThanOrEqual(76);
    expect(rows.props).toBeGreaterThanOrEqual(60);
    expect(rows.texts).toBeGreaterThanOrEqual(25);
  });

  it('becomes a table for the master plan', () => {
    const rows = [{ id: 'a', name: 'Screens', planned: 3, there: 1, plan: ['w', 'x', 'y'], missing: ['x', 'y'] }];
    expect(table(rows, [{ status: 'done' }, { status: 'taken' }])).toContain('| Screens | 1 | 3 | 33 % |');
  });
});

describe('the journal', () => {
  it('shows the newest page first, with what comes next', () => {
    put('docs/journal/README.md', '# Journal\n');
    put('docs/journal/2026-12-24-a.md', '# Old\n\n## Next\nNothing.\n');
    put('docs/journal/2026-12-29-b.md', '# New\n\n## Next\n1. Paint the door.\n');
    expect(journal(small).map((p) => [p.title, p.next])).toEqual([
      ['New', '1. Paint the door.'],
      ['Old', 'Nothing.'],
    ]);
  });
});

describe('this repository', () => {
  it('names one branch for everybody, and AGENTS.md says the same', () => {
    const { branch } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).config;
    expect(readFileSync(join(root, 'AGENTS.md'), 'utf8')).toContain(`git switch ${branch}`);
  });

  it('has a backlog without mistakes, and a task for everything that is missing', () => {
    const tasks = readTasks();
    expect([...problems(tasks), ...gaps(tasks)]).toEqual([]);
  });
});
