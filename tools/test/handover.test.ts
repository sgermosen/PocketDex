/** What one account leaves for the next one: the measured state, the backlog and the journal. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { journal, lastWord } from '../journal.mjs';
import { measure } from '../measure.mjs';
import { subject } from '../save.mjs';
import { table } from '../status.mjs';
import {
  begun,
  change,
  clashes,
  free,
  gaps,
  halfway,
  inOrder,
  mayBeTakenOver,
  parse,
  problems,
  readTasks,
  silentFor,
  tasksOf,
  waitsFor,
  warnings,
} from '../tasks.mjs';
import { broken, causes, toLeaveOut } from '../type-errors.mjs';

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

  it('names files that are there, until somebody works on it and moves them', () => {
    const elsewhere = TASK.replace('[there.ts, ', '[gone.ts, ');
    expect(check(elsewhere).join()).toMatch(/does not exist: gone\.ts/);
    const taken = change(elsewhere, { status: 'taken', by: '2026-12-29-a', since: '2026-12-29 21:40' });
    expect(check(`${taken}\n## Where it stands\nMoved to its new home.\n`)).toEqual([]);
  });

  it('cannot be taken by somebody without a page in the journal', () => {
    const stranger = change(TASK, { status: 'taken', by: '2026-12-30-c', since: '2026-12-30 08:00' });
    expect(check(`${stranger}\n## Where it stands\nHalf.\n`).join()).toMatch(/no page in docs\/journal/);
  });

  it('may have its list in one line or below its name', () => {
    const below = TASK.replace('files: [there.ts, later.ts (new)]', 'files:\n  - there.ts\n  - later.ts (new)');
    expect(parse('T-1.md', below)).toMatchObject({ files: ['there.ts', 'later.ts (new)'] });
    expect({ ...parse('T-1.md', below), body: '' }).toEqual({ ...parse('T-1.md', TASK), body: '' });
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

  it('may be reserved by whoever has the task that it waits for', () => {
    const [well, bucket] = [TASK, TASK.replace('T-101', 'T-102').replace('needs: []', 'needs: [T-101]')].map((text) =>
      parse('T-1.md', text),
    );
    const tasks = [{ ...well, status: 'taken', by: '2026-12-29-a' }, bucket];
    expect(waitsFor(bucket, tasks, '2026-12-29-a')).toEqual([]);
    expect(waitsFor(bucket, tasks, '2026-12-30-a')).toEqual(['T-101']);
    expect(waitsFor(bucket, tasks)).toEqual(['T-101']);
    // a page that somebody has given back is no reason any more
    expect(waitsFor(bucket, [{ ...well, by: '2026-12-29-a' }, bucket], '2026-12-29-a')).toEqual(['T-101']);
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

describe('what comes next', () => {
  const task = (id: string, more: object = {}) => ({
    id,
    file: `${id}.md`,
    status: 'open',
    files: [`${id}.ts`],
    body: '## Goal',
    ...more,
  });
  const ids = (tasks: { id: string }[]) => tasks.map((t) => t.id);

  it('is what the last one has named, then what somebody has begun, then the order of the numbers', () => {
    const half = task('T-3', { body: '## Goal\n\n## Where it stands\nThe hole is dug.' });
    const tasks = [task('T-1'), task('T-2'), half, task('T-4'), task('T-5')];
    expect(ids(inOrder(tasks, 'First T-5, then T-2 and again T-5.'))).toEqual(['T-5', 'T-2', 'T-3', 'T-1', 'T-4']);
    expect(ids(inOrder(tasks))).toEqual(['T-3', 'T-1', 'T-2', 'T-4', 'T-5']);
  });

  it('a task that somebody has begun does not wait any more for what it needs', () => {
    const started = '## Goal\n\n## Where it stands\nJust started.';
    const waiting = task('T-2', { needs: ['T-1'], body: started });
    const half = { ...waiting, body: started.replace('Just started.', 'Half of it works.') };
    expect([begun(waiting), begun(half), begun({ ...half, status: 'done' })]).toEqual([false, true, false]);
    expect([free(waiting, [task('T-1'), waiting]), free(half, [task('T-1'), half])]).toEqual([false, true]);
  });

  it('what somebody had to leave in the middle is named for whoever comes next, what was only reserved or written is not', () => {
    const says = (id: string, text: string, more = {}) =>
      task(id, { body: `## Goal\n\n## Where it stands\n${text}`, ...more });
    const tasks = [
      says('T-1', 'PAUSED since Wednesday. The rope is missing.'),
      says('T-2', 'Not begun. It was only reserved.\n\n**Seen from outside:** the well is deep.'),
      says('T-3', 'Nobody has begun. Found while playing.'),
      says('T-4', ''),
      says('T-5', 'Half of it works.', { status: 'taken' }),
      says('T-6', 'Half of it works.', { status: 'done' }),
      says('T-7', 'The first letter is written.', { tier: 'human' }),
      task('T-8'),
    ];
    expect(ids(halfway(tasks as never[]))).toEqual(['T-1']);
  });

  it('two tasks that change the same file are not done at the same time, except when everybody adds a line to it', () => {
    const taken = task('T-1', { status: 'taken', files: ['well.ts', 'list.ts'] });
    const next = task('T-2', { files: ['well.ts (new)'] });
    const listed = ['T-3', 'T-4', 'T-5'].map((id) => task(id, { files: ['list.ts'] }));
    const tasks = [taken, next, ...listed];
    expect([clashes(next, tasks), clashes(tasks[2], tasks)]).toEqual([['T-1'], []]);
  });

  it('two people with the same file in their hands hear about it, one person with two tasks does not', () => {
    const taken = (id: string, by: string, ...files: string[]) => task(id, { status: 'taken', by, files });
    const tasks = [
      taken('T-1', '2026-12-29-a', 'well.ts', 'list.ts'),
      taken('T-2', '2026-12-29-b', 'well.ts (new)', 'rope.ts'),
      taken('T-3', '2026-12-29-b', 'rope.ts', 'list.ts'),
      task('T-4', { files: ['well.ts', 'list.ts'] }),
      task('T-5', { files: ['list.ts'] }),
    ];
    expect(warnings(tasks)).toEqual(['Careful: T-1 (2026-12-29-a) and T-2 (2026-12-29-b) both change well.ts']);
  });

  it('a commit names the tasks whose files it changes', () => {
    const tasks = [
      task('T-1', { status: 'taken', files: ['app/well/*', 'list.ts'] }),
      task('T-2', { status: 'taken', files: ['rope.ts (new)'] }),
      task('T-3'),
    ];
    expect(tasksOf(['app/well/deep/water.ts', 'rope.ts', 'T-3.ts', 'other.ts'], tasks)).toEqual(['T-1', 'T-2']);
    expect(tasksOf(['tasks/T-2.md'], tasks)).toEqual(['T-2']);
    expect(subject(['docs/a.md', 'docs/b.md'], tasks)).toBe('Work in progress in docs/a.md, docs/b.md');
  });
});

describe('what the compiler says', () => {
  const output =
    'FAIL apps/mobile\napps/mobile/src/a b.tsx(9,1): error TS1: no\n  Type (3,4): error\nsrc/c.ts(1,2): error TS2: no\n';

  it('names the files that have to stay out', () => {
    expect(broken(output)).toEqual(['apps/mobile/src/a b.tsx', 'src/c.ts']);
    expect(broken('ok  apps/mobile\n')).toEqual([]);
  });

  const files: Record<string, string> = {
    'app/walk/Walk.tsx': "import { Button } from '../ui/index.ts';\nimport type { Rules } from '@game/core';\n",
    'app/ui/index.ts': "export { Button } from './Button.tsx';\nexport { Sheet } from './Sheet.tsx';\n",
    'app/ui/Button.tsx': "import { colour } from './colour.ts';\nimport '../walk/Walk.tsx';\n",
    'app/ui/colour.ts': '',
  };
  const read = (file: string) => files[file];

  it('finds the change that has broken a file which nobody has touched, the nearest one first', () => {
    const packages = { '@game/core': 'packages/core' };
    expect(causes('app/walk/Walk.tsx', ['app/ui/colour.ts', 'app/ui/Sheet.tsx'], read)).toEqual(['app/ui/Sheet.tsx']);
    expect(causes('app/walk/Walk.tsx', ['app/ui/colour.ts'], read)).toEqual(['app/ui/colour.ts']);
    expect(causes('app/walk/Walk.tsx', ['packages/core/src/api.ts'], read, packages)).toEqual([
      'packages/core/src/api.ts',
    ]);
    expect(causes('app/walk/Walk.tsx', ['app/map/Map.tsx'], read)).toEqual([]);
  });

  it('lets only wait what has an error or has caused one, and a whole package only when nobody knows why', () => {
    const changed = ['app/walk/Walk.tsx', 'app/ui/colour.ts', 'app/map/Map.tsx', 'docs/plan.json'];
    expect(toLeaveOut(['app/walk/Walk.tsx'], changed, read)).toEqual(['app/walk/Walk.tsx']);
    expect(toLeaveOut(['app/ui/index.ts'], changed.slice(1), read)).toEqual(['app/ui/colour.ts']);
    expect(toLeaveOut(['app/map/types.d.ts'], changed, read)).toEqual(['app/map/Map.tsx']);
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
    put(
      'packages/content/src/realms/attic.ts',
      "export const species = inRealm('attic', 1, []);\nexport const realm = { props: [{ id: 'hat-tower', on: 'grass' }] };\n",
    );
    put('packages/content/looks/props/hat-tower.json', '{}');

    const rows = Object.fromEntries(measure(small).map((r) => [r.id, r]));
    // the globe is written, but the app does not know it yet
    expect(rows.screens).toMatchObject({ planned: 2, there: 1, missing: ['globe'] });
    expect(rows.routes).toMatchObject({ planned: 2, there: 1, missing: ['POST /v1/gifts'] });
    expect(rows.texts).toMatchObject({ planned: 2, there: 1, missing: ['globe'] });
    // every globe has a well of its own, although nobody has to name it
    expect(rows.props).toMatchObject({ planned: 2, there: 1, missing: ['well-attic'] });
  });

  it('finds the plan in the real files: nobody renamed a contract without telling this tool', () => {
    const rows = Object.fromEntries(measure().map((r) => [r.id, r.planned]));
    expect(rows).toMatchObject({ room: 3, live: 1, creatures: 368 });
    expect(rows.scenes).toBeGreaterThanOrEqual(8);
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

  it('a page that was opened a minute ago does not hide what the last one has left', () => {
    put('docs/journal/TEMPLATE.md', '# A page\n\n## Next\n1. The very next step.\n');
    put('docs/journal/2026-12-30-a.md', '# A page\n\n## Next\n1. The very next step.\n');
    expect(lastWord(small)).toMatchObject({ title: 'New', next: '1. Paint the door.' });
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
