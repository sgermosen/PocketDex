/**
 * Two accounts, one after the other and at the same time, with the real tools and a real git.
 * This is what has to work on the day when somebody is cut off in the middle of a sentence.
 */
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { free, parse, problems, warnings } from '../tasks.mjs';

const tools = fileURLToPath(new URL('../', import.meta.url));
const world = mkdtempSync(join(tmpdir(), 'relay-'));
afterAll(() => rmSync(world, { recursive: true, force: true }));

const who = { GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@example.com' };
const env = {
  ...process.env,
  ...who,
  GIT_COMMITTER_NAME: 'a',
  GIT_COMMITTER_EMAIL: 'a@example.com',
  GIT_CONFIG_GLOBAL: join(world, 'none'),
  TMPDIR: world,
};
const GITHUB = join(world, 'github.git');
const git = (folder: string, ...args: string[]) =>
  execFileSync('git', args, { cwd: folder, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const onGitHub = (file: string) => {
  const { status, stdout } = spawnSync('git', ['show', `shared:${file}`], { cwd: GITHUB, env, encoding: 'utf8' });
  return status === 0 ? stdout : null;
};

const task = (id: string, needs = '', parts = '') => `---
id: ${id}
title: Dig the well
phase: 1
tier: sonnet
size: S
area: app
status: open
needs: [${needs}]
files: [src/${id}.ts (new)]
verify: npm test
parts: [${parts}]
---

## Goal
Water.

## Steps
1. Dig.

## Done when
- [ ] Wet
`;

/** Says about a file with the word WRONG what the compiler would say, and the same about a user of a contract that has changed. */
const TYPECHECK = `
import { readdirSync, readFileSync, appendFileSync } from 'node:fs';
appendFileSync(process.env.TMPDIR + '/checks', 'x');
const read = (f) => readFileSync('src/' + f, 'utf8');
const bad = readdirSync('src').filter((f) => read(f).includes('WRONG'));
if (readdirSync('src').includes('contract.ts') && read('contract.ts').includes('two') && !read('user.ts').includes('two')) bad.push('user.ts');
for (const f of bad) console.log('src/' + f + '(1,1): error TS1: no');
process.exit(bad.length ? 1 : 0);
`;

/** A person or an agent with a fresh copy of the repository. */
function account(name: string) {
  const folder = join(world, name);
  git(world, 'clone', '--quiet', '--branch', 'shared', GITHUB, folder);
  const put = (file: string, text: string) => {
    mkdirSync(dirname(join(folder, file)), { recursive: true });
    writeFileSync(join(folder, file), text);
  };
  return {
    folder,
    put,
    read: (file: string) => (existsSync(join(folder, file)) ? readFileSync(join(folder, file), 'utf8') : null),
    /** Begins a command and goes on, as two people in two places do. */
    start: (tool: string, ...args: string[]) =>
      new Promise<{ ok: boolean; says: string }>((resolve) => {
        execFile(process.execPath, [`tools/${tool}.mjs`, ...args], { cwd: folder, env }, (problem, stdout, stderr) =>
          resolve({ ok: !problem, says: `${stdout}${stderr}` }),
        );
      }),
    /** The commands of the real tools: what they say and whether they worked. */
    run: (tool: string, ...args: string[]) => {
      const { status, stdout, stderr } = spawnSync(process.execPath, [`tools/${tool}.mjs`, ...args], {
        cwd: folder,
        env,
        encoding: 'utf8',
      });
      return { ok: status === 0, says: `${stdout}${stderr}` };
    },
    shell: (command: string) => execFileSync('sh', ['-c', command], { cwd: folder, env, encoding: 'utf8' }),
  };
}

beforeEach(() => {
  for (const name of readdirSync(world)) rmSync(join(world, name), { recursive: true, force: true });
  git(world, 'init', '--quiet', '--bare', '--initial-branch', 'shared', GITHUB);
  const first = join(world, 'first');
  mkdirSync(first);
  git(first, 'init', '--quiet', '--initial-branch', 'shared');
  for (const file of readdirSync(tools).filter((f) => f.endsWith('.mjs')))
    cpSync(join(tools, file), join(first, 'tools', file));
  const files = {
    'tools/typecheck.mjs': TYPECHECK,
    'package.json': '{ "type": "module", "config": { "branch": "shared" } }\n',
    'src/contract.ts': 'one\n',
    'src/user.ts': "import './contract.ts';\none\n",
    'docs/journal/TEMPLATE.md': '# What this is about\n\n## Next\n1. The very next step.\n',
    'docs/journal/2026-12-24-a.md': '# Old\n\n## Next\nT-002, then T-001.\n',
    'tasks/T-001-dig.md': task('T-001', '', 'live//v1/ws'),
    'tasks/T-002-drink.md': task('T-002', 'T-001'),
  };
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(first, file)), { recursive: true });
    writeFileSync(join(first, file), text);
  }
  git(first, 'add', '--all');
  git(first, 'commit', '--quiet', '-m', 'first');
  git(first, 'push', '--quiet', GITHUB, 'shared');
});

const checks = () => (existsSync(join(world, 'checks')) ? readFileSync(join(world, 'checks'), 'utf8').length : 0);
const SLOW = 120_000;

describe('when an account is cut off', () => {
  it(
    'the next one finds everything, even half a sentence, and goes on',
    () => {
      const first = account('a');
      expect(first.run('tasks', 'take', 'T-001', '--by', '2026-12-29-a').says).toMatch(
        /is your page now[\s\S]*T-001 is yours, and everybody can see it/,
      );
      expect(onGitHub('tasks/T-001-dig.md')).toMatch(/^status: taken\nsince: .*\nby: 2026-12-29-a$/m);
      expect(onGitHub('docs/journal/2026-12-29-a.md'), 'the new page').not.toBeNull();
      expect(first.run('save').says, 'nothing is left to say').toMatch(/no news/);
      expect(git(first.folder, 'status', '--porcelain')).toBe('');
      expect(checks(), 'a task and a page need no compiler').toBe(0);

      first.put('docs/journal/2026-12-29-a.md', '# The well\n\n## Next\n1. T-001: the rope.\n');
      first.put('src/T-001.ts', 'deep\n');
      first.put('src/rope.ts', 'WRO');
      first.put('src/half.ts', 'WRONG, and here somebody was cut o');
      expect(first.run('save', '--trailer', 'Signed-off-by: a')).toMatchObject({ ok: true });
      expect(onGitHub('src/T-001.ts')).toBe('deep\n');
      expect(onGitHub('src/half.ts')).toBeNull();
      expect(git(GITHUB, 'log', '-1', '--format=%s|%(trailers:key=Signed-off-by,valueonly)', 'shared').trim()).toBe(
        'Work in progress: T-001|a',
      );

      const second = account('b');
      const status = second.run('status').says;
      expect(status).toMatch(/in work +T-001 Dig the well · 2026-12-29-a · last sign 0 minutes ago/);
      expect(status).toMatch(/What comes next, says docs\/journal\/2026-12-29-a.md:\n1. T-001: the rope./);
      const [, takeOver = ''] = /half +src\/half.ts: .*\n +(git apply .*)/.exec(status) ?? [];
      expect(second.run('tasks', 'take', 'T-001', '--by', '2026-12-29-b')).toMatchObject({ ok: false });
      expect(second.run('tasks', 'stopped', '2026-12-29-a').says).toMatch(/T-001 is free again/);
      expect(second.run('tasks', 'take', 'T-001', '--by', '2026-12-29-b')).toMatchObject({ ok: true });
      second.shell(takeOver);
      expect(second.read('src/half.ts')).toBe('WRONG, and here somebody was cut o');

      second.put('src/half.ts', 'whole\n');
      second.run('save');
      expect(onGitHub('src/half.ts')).toBe('whole\n');
      expect(git(GITHUB, 'ls-tree', '-r', '--name-only', 'shared')).not.toMatch(/\.patch/);
      expect(onGitHub('docs/journal/2026-12-29-b.md'), 'the new page').not.toBeNull();
    },
    SLOW,
  );

  it(
    'a change that needs a change of somebody else stays together',
    () => {
      const one = account('a');
      one.put('src/contract.ts', 'two\n');
      one.put('src/free.ts', 'free\n');
      one.put('docs/plan.md', 'plan\n');
      expect(one.run('save').says).toMatch(
        /with type errors, so only in tasks\/unfinished\/\w+\.patch: src\/contract.ts/,
      );
      const there = ['src/contract.ts', 'src/free.ts', 'docs/plan.md'].map(onGitHub);
      expect(there, 'only what belongs together has to wait').toEqual(['one\n', 'free\n', 'plan\n']);
      // nothing was taken away from the one who works on it
      expect(one.read('src/contract.ts')).toBe('two\n');
      one.put('src/user.ts', 'two\n');
      expect(one.run('save').says).not.toMatch(/patch/);
      expect([onGitHub('src/contract.ts'), onGitHub('src/user.ts')]).toEqual(['two\n', 'two\n']);
    },
    SLOW,
  );
});

describe('a note for the next commit', () => {
  it(
    'waits for something new, but a wish for a machine of GitHub does not',
    () => {
      const one = account('a');
      const said = () => git(GITHUB, 'log', '-1', '--format=%B', 'shared').trim();
      one.put('../said/a.md', 'The rope holds.\n');
      expect(one.run('save', '--notes', '../said').says).toMatch(/no news/);
      expect(said()).toBe('first');
      expect(one.read('../said/a.md'), 'it is still waiting').toBe('The rope holds.\n');

      one.put('../said/a.md', 'Look well-1: well\n');
      expect(one.run('save', '--notes', '../said', '--trailer', 'Signed-off-by: a').says).toMatch(
        /is on GitHub, 0 files/,
      );
      expect(said()).toBe('Look well-1: well\n\nSigned-off-by: a');
      expect(one.read('../said/a.md'), 'it was heard').toBeNull();
    },
    SLOW,
  );
});

describe('when two accounts work at the same time', () => {
  it(
    'only one of them gets a task, also when they ask in the same second',
    async () => {
      const all = ['a', 'b', 'c'].map((letter) => ({ letter, of: account(letter) }));
      const asked = await Promise.all(
        all.map(({ letter, of }) => of.start('tasks', 'take', 'T-001', '--by', `2026-12-29-${letter}`)),
      );
      expect(asked.filter(({ ok }) => ok)).toHaveLength(1);
      const winner = all[asked.findIndex(({ ok }) => ok)]!.letter;
      expect(onGitHub('tasks/T-001-dig.md')).toContain(`by: 2026-12-29-${winner}`);
      for (const [i, { ok, says }] of asked.entries()) {
        if (ok) continue;
        expect(says).toMatch(new RegExp(`T-001 is taken by 2026-12-29-${winner}, last sign 0 minutes ago`));
        // nothing is left of the attempt, neither here nor there
        expect(git(all[i]!.of.folder, 'status', '--porcelain')).toBe('');
        expect(onGitHub(`docs/journal/2026-12-29-${all[i]!.letter}.md`)).toBeNull();
      }
    },
    SLOW,
  );

  it(
    'one of them can take a task while the folder is full of other things, and keeps all of them',
    () => {
      const [one, other] = [account('a'), account('b')];
      one.put('src/one.ts', '1\n');
      one.put('src/user.ts', 'one says\n');
      one.run('save');
      // the same line in both hands: this folder cannot be saved, and nobody else has its commit
      other.put('src/user.ts', 'other says\n');
      expect(other.run('save')).toMatchObject({ ok: false });
      other.put('tasks/T-001-dig.md', `${task('T-001', '', 'live//v1/ws')}\n## Seen from outside\nStones.\n`);
      const taken = other.run('tasks', 'take', 'T-001', '--by', '2026-12-29-b', '--trailer', 'Signed-off-by: b');
      expect(taken.says).toMatch(/T-001 is yours, and everybody can see it/);
      expect(git(GITHUB, 'log', '-1', '--format=%s|%(trailers:key=Signed-off-by,valueonly)', 'shared').trim()).toBe(
        'T-001: 2026-12-29-b begins|b',
      );
      expect(git(GITHUB, 'show', '--name-only', '--format=', 'shared').trim().split('\n')).toEqual([
        'docs/journal/2026-12-29-b.md',
        'tasks/T-001-dig.md',
      ]);
      expect(other.read('src/user.ts')).toBe('other says\n');
      expect(other.read('tasks/T-001-dig.md')).toMatch(/by: 2026-12-29-b[\s\S]*Stones\.[\s\S]*Just started\./);
    },
    SLOW,
  );

  it(
    'whoever has nothing to save still gets what the others have pushed',
    () => {
      const [one, other] = [account('a'), account('b')];
      one.put('src/one.ts', '1\n');
      one.run('save');
      expect(other.run('save').says).toMatch(/no news from here, and what the others have pushed came in/);
      expect(other.read('src/one.ts')).toBe('1\n');
      expect(git(other.folder, 'status', '--porcelain')).toBe('');
      expect(other.run('save').says).toMatch(/no news\n/);
      // without network there is no news either, and nobody is stopped by that
      git(other.folder, 'remote', 'set-url', 'origin', join(world, 'nowhere.git'));
      expect(other.run('save')).toMatchObject({ ok: true });
    },
    SLOW,
  );

  it(
    'every new task gets a number of its own, also when they ask in the same second',
    async () => {
      const all = ['a', 'b', 'c'].map(account);
      const asked = await Promise.all(
        all.map((of, i) => of.start('tasks', 'new', `Plant tree number ${i}, near "the well"`, '--size', 'S')),
      );
      expect(asked.map(({ ok }) => ok)).toEqual([true, true, true]);
      const files = asked.map(({ says }) => says.match(/tasks\/T-\d{3}-[a-z0-9-]+\.md/)![0]);
      const numbers = files.map((file) => file.slice(6, 11));
      const highest = Math.max(
        ...readdirSync(join(all[0]!.folder, 'tasks')).map((name) => Number(name.slice(2, 5)) || 0),
      );
      expect(new Set(numbers).size, 'nobody shares a number').toBe(3);
      expect(Math.max(...numbers.map((id) => Number(id.slice(2))))).toBeGreaterThanOrEqual(highest);
      for (const [i, file] of files.entries()) {
        const text = onGitHub(file)!;
        expect(text).toBe(all[i]!.read(file));
        const made = parse(file.slice(6), text);
        expect(made).toMatchObject({ id: numbers[i], size: 'S', title: `Plant tree number ${i}, near "the well"` });
        expect(problems([made])).toEqual([]);
        expect(free(made, [made]), 'nobody begins what is not written yet').toBe(false);
        expect(warnings([made])).toEqual([
          `Careful: ${numbers[i]} has a number and no text yet, so nobody can begin it`,
        ]);
      }
      const written = all[0]!.read(files[0]!)!.replace(/Somebody is writing.*/, 'Shade.');
      all[0]!.put(files[0]!, written);
      expect(all[0]!.run('save')).toMatchObject({ ok: true });
      expect(onGitHub(files[0]!)).toContain('Shade.');
      expect(free(parse(files[0]!.slice(6), written), [])).toBe(true);
      expect(all[0]!.run('tasks', 'new', 'Plant', '--size', 'XXL').says).toMatch(/unknown size "XXL"/);
      expect(all[0]!.run('tasks', 'new').says).toMatch(/What is there to do\?/);
    },
    SLOW,
  );

  it(
    'nobody writes into the page of somebody else, or begins what is finished',
    () => {
      const [one, other] = [account('a'), account('b')];
      one.run('tasks', 'take', 'T-001', '--by', '2026-12-29-a');
      expect(other.run('tasks', 'take', 'T-001', '--by', '2026-12-29-a').says).toMatch(
        /docs\/journal\/2026-12-29-a\.md is on GitHub already: take the next letter/,
      );
      one.put('apps/server/src/live.ts', "router.live('/v1/ws');\n");
      one.run('tasks', 'done', 'T-001');
      one.run('save');
      expect(other.run('tasks', 'take', 'T-001', '--by', '2026-12-29-b')).toMatchObject({ ok: false });
      expect(onGitHub('tasks/T-001-dig.md')).toContain('status: done');
    },
    SLOW,
  );

  it(
    'without a network a task is taken here, and says so',
    () => {
      const one = account('a');
      git(one.folder, 'remote', 'set-url', 'origin', join(world, 'nowhere'));
      const alone = one.run('tasks', 'take', 'T-001', '--by', '2026-12-29-a');
      expect(alone).toMatchObject({ ok: true });
      expect(alone.says).toMatch(/GitHub did not answer[\s\S]*Before you begin: npm run save/);
      expect(one.read('tasks/T-001-dig.md')).toMatch(/by: 2026-12-29-a[\s\S]*Just started\./);
      expect(one.read('docs/journal/2026-12-29-a.md')).not.toBeNull();

      git(one.folder, 'switch', '--quiet', '-c', 'my-own');
      expect(one.run('tasks', 'take', 'T-001', '--by', '2026-12-29-a').says).toMatch(/You are on "my-own"/);
    },
    SLOW,
  );

  it(
    'the work of both arrives, and each has the work of the other',
    () => {
      const [one, other] = [account('a'), account('b')];
      one.put('src/one.ts', '1\n');
      other.put('src/other.ts', '2\n');
      one.run('save');
      expect(other.run('save')).toMatchObject({ ok: true });
      expect([onGitHub('src/one.ts'), onGitHub('src/other.ts'), other.read('src/one.ts')]).toEqual([
        '1\n',
        '2\n',
        '1\n',
      ]);
      expect(git(other.folder, 'status', '--porcelain')).toBe('');
    },
    SLOW,
  );

  it(
    'somebody in the middle of a sentence gets what others have written into the same file',
    () => {
      const one = account('a');
      const lines = Array.from({ length: 20 }, (_, i) => `line ${i}`);
      const text = (...changes: [number, string][]) => {
        const all = [...lines];
        for (const [i, line] of changes) all[i] = line;
        return `${all.join('\n')}\n`;
      };
      one.put('src/long.ts', text());
      one.put('src/list.ts', text());
      one.run('save');
      const other = account('b');
      one.put('src/long.ts', text([1, 'from one']));
      one.put('src/list.ts', text([1, 'from one']));
      one.put('src/one.ts', '1\n');
      one.run('save');

      other.put('src/long.ts', text([18, 'WRONG']));
      other.put('docs/other.md', 'done\n');
      const saved = other.run('save');
      expect(saved).toMatchObject({ ok: true });
      expect(saved.says).not.toMatch(/Others have changed/);
      expect(other.read('src/long.ts')).toBe(text([1, 'from one'], [18, 'WRONG']));
      expect(other.read('src/list.ts')).toBe(text([1, 'from one']));
      expect(other.read('src/one.ts')).toBe('1\n');
      expect(git(other.folder, 'status', '--porcelain')).toMatch(/^ M src\/long\.ts$/m);
      expect(onGitHub('src/long.ts')).toBe(text([1, 'from one']));

      // the same line: nothing is touched, and it says where
      one.put('src/long.ts', text([1, 'from one'], [18, 'also from one']));
      one.put('src/two.ts', '2\n');
      one.run('save');
      other.put('docs/other.md', 'more\n');
      expect(other.run('save').says).toMatch(/same lines in files that are open here: src\/long\.ts\./);
      expect(other.read('src/long.ts')).toBe(text([1, 'from one'], [18, 'WRONG']));
      expect(other.read('src/two.ts')).toBeNull();
    },
    SLOW,
  );

  it(
    'the same line in both hands is said loudly, and no file is spoiled',
    () => {
      const [one, other] = [account('a'), account('b')];
      one.put('src/user.ts', 'one says\n');
      other.put('src/user.ts', 'other says\n');
      one.run('save');
      const late = other.run('save');
      expect(late).toMatchObject({ ok: false });
      expect(late.says).toMatch(/NOT SAVED.*same lines in src\/user.ts/);
      expect(other.read('src/user.ts')).toBe('other says\n');
      expect(onGitHub('src/user.ts')).toBe('one says\n');
    },
    SLOW,
  );
});

it(
  'what is too large stays where it is, except a file that a task names',
  () => {
    const one = account('a');
    one.run('tasks', 'take', 'T-001', '--by', '2026-12-29-a');
    one.put('film.mp4', 'x'.repeat(700_000));
    one.put('src/T-001.ts', `// ${'x'.repeat(700_000)}`);
    expect(one.run('save').says).toMatch(/too large, only here: film\.mp4$/m);
    expect(onGitHub('film.mp4')).toBeNull();
    expect(onGitHub('src/T-001.ts')).not.toBeNull();
  },
  SLOW,
);

it(
  'a task is not finished while one of its parts is missing',
  () => {
    const one = account('a');
    one.run('tasks', 'take', 'T-001', '--by', '2026-12-29-a');
    expect(one.run('tasks', 'done', 'T-001')).toMatchObject({ ok: false });
    one.put('apps/server/src/live.ts', "router.live('/v1/ws');\n");
    const done = one.run('tasks', 'done', 'T-001');
    expect(done).toMatchObject({ ok: true });
    expect(done.says).toMatch(/Not ticked[\s\S]*Wet/);
    expect(one.run('tasks', 'next').says).toMatch(/T-002/);
  },
  SLOW,
);
