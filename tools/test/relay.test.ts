/**
 * Two accounts, one after the other and at the same time, with the real tools and a real git.
 * This is what has to work on the day when somebody is cut off in the middle of a sentence.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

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
      expect(first.run('tasks', 'take', 'T-001', '--by', '2026-12-29-a').says).toMatch(/is your page now/);
      expect(first.run('save').says).toMatch(/is on GitHub, 2 files/);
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

describe('when two accounts work at the same time', () => {
  it(
    'only one of them gets a task',
    () => {
      const [one, other] = [account('a'), account('b')];
      one.run('tasks', 'take', 'T-001', '--by', '2026-12-29-a');
      one.run('save');
      const late = other.run('tasks', 'take', 'T-001', '--by', '2026-12-29-b');
      expect(late).toMatchObject({ ok: false });
      expect(late.says).toMatch(/Somebody has just changed T-001: git pull/);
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
