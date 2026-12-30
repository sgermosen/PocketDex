/** Whoever continues here knows the project only from its documents. What they promise has to be there. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { documentProblems, repository } from '../documents.mjs';
import { gitIn } from '../git.mjs';

/** A small repository: some documents, some other files, one package, and settings that git does not know. */
const problemsOf = (documents: Record<string, string>) => {
  const there = [...Object.keys(documents), 'docs', 'docs/images/well.webp', 'tools', 'tools/dig.mjs', 'apps/server'];
  return documentProblems({
    files: Object.keys(documents),
    read: (file: string) => documents[file] ?? '',
    exists: (path: string) => there.includes(path),
    ignored: (paths: string[]) => paths.filter((path) => path.startsWith('infra/secrets')),
    scripts: { '': ['check', 'dev:app'], '@game/server': ['cli'], 'apps/server': ['cli'] },
  });
};
/** One document in the folder docs. */
const inA = (text: string) => problemsOf({ 'docs/A.md': text, 'docs/B.md': '# Well\n' });

describe('a link', () => {
  it('may lead to a file, a folder, a heading or another website', () => {
    expect(
      inA(
        '# Water\n[b](B.md), [b](/docs/B.md "a title"), [heading](B.md#well), [here](#water), [folder](../tools/)\n' +
          '![picture](images/well.webp) [web](https://example.com/none.md) [mail](mailto:a@example.com) [below][b]\n\n[b]: B.md',
      ),
    ).toEqual([]);
  });

  it('that leads nowhere is named with its file and line, however it is written', () => {
    expect(inA('One\n\n[c](C.md)')).toEqual(['docs/A.md:3 the link to "C.md" leads nowhere']);
    expect(inA('[a long\ntext](../C.md#x) and ![](images/none.webp)\n\n[c]: C.md')).toEqual([
      'docs/A.md:2 the link to "../C.md" leads nowhere',
      'docs/A.md:2 the link to "images/none.webp" leads nowhere',
      'docs/A.md:4 the link to "C.md" leads nowhere',
    ]);
  });

  it('counts in a task and in the journal as well', () => {
    const text = '[c](C.md)';
    expect(problemsOf({ 'tasks/T-101-dig.md': text, 'docs/journal/2026-12-29-a.md': text })).toHaveLength(2);
  });

  it('is only an example in backticks and in a code fence, and {{WEBSITE}} is filled in later', () => {
    expect(inA('`[c](C.md)`, `` `[c](C.md) ``, `over\ntwo [c](C.md)`, [web]({{WEBSITE}}/privacy)')).toEqual([]);
    expect(inA('1. A list\n\n   ```md\n   One\n\n   [c](C.md)\n   ```\n~~~\n[c](C.md)\n~~~')).toEqual([]);
    expect(inA('````md\n```\n[c](C.md)\n```\n````\n[c](C.md)')).toEqual([
      'docs/A.md:6 the link to "C.md" leads nowhere',
    ]);
    expect(inA('A lonely ` sign\n\n[c](C.md)\n\nand ` another')).toHaveLength(1);
  });
});

describe('a heading', () => {
  it.each([
    ['3.5 Keys that you make yourself', '35-keys-that-you-make-yourself'],
    ['1 · Cozy Hollow (`cozy-hollow`) · play', '1--cozy-hollow-cozy-hollow--play'],
    ['¿Qué pasa? **¡Mañana!**', 'qué-pasa-mañana'],
    ['Read [the guide](B.md) & `__game`', 'read-the-guide--__game'],
  ])('"%s" is called #%s', (heading, name) => {
    expect(inA(`## ${heading}\n[there](#${name})`)).toEqual([]);
    expect(inA(`## ${heading}\n[there](#${name}-1)`)).toEqual([`docs/A.md:2 docs/A.md has no heading "#${name}-1"`]);
  });

  it('that stands there twice gets a number, and a place can have a name of its own', () => {
    expect(inA('## Rope\n## Rope\n<a id="knot"></a>\n[1](#rope) [2](#rope-1) [3](#knot)')).toEqual([]);
    expect(inA('## Rope\n[2](#rope-1)')).toEqual(['docs/A.md:2 docs/A.md has no heading "#rope-1"']);
  });

  it('is looked up in the other document, and what a code fence shows is none', () => {
    expect(inA('[b](B.md#bucket)')).toEqual(['docs/A.md:1 docs/B.md has no heading "#bucket"']);
    expect(inA('```bash\n# Rope\n<a id="knot"></a>\n```\n[1](#rope) [2](#knot)')).toHaveLength(2);
  });

  it('may be written as the browser copies it, and a lone % is only a sign', () => {
    expect(inA('## Qué\n[there](#qu%C3%A9)')).toEqual([]);
    expect(inA('[half](50%.md)')).toEqual(['docs/A.md:1 the link to "50%.md" leads nowhere']);
  });
});

describe('a command', () => {
  it('needs a script of the root, or of the package that it names', () => {
    expect(inA('`npm run check`, `npm run dev:app -- --port 1`. Or npm run check, then `npm run\ncheck`.')).toEqual([]);
    expect(inA('`{ "all": "npm run check" }` (npm run check)')).toEqual([]);
    expect(inA('`npm run check && npm run cli -w @game/server`, `npm run -s -w apps/server cli`')).toEqual([]);
    expect(inA('`npm run check -- -w 2`')).toEqual([]);
    expect(inA('Text\n`npm run simulat && npm run check`')).toEqual(['docs/A.md:2 there is no script "simulat"']);
    expect(inA('`npm run cli`, `npm run check -w @game/server`,\n`npm run --workspace=apps/serve cli`')).toEqual([
      'docs/A.md:1 there is no script "cli"',
      'docs/A.md:1 there is no script "check" in @game/server',
      'docs/A.md:2 there is no package "apps/serve"',
    ]);
  });

  it('counts in a code fence too, and every one of a line, but not what a remark says about it', () => {
    expect(inA('```bash\nnpm run check   # -w is for packages\nnpm run chek\n```')).toEqual([
      'docs/A.md:3 there is no script "chek"',
    ]);
    expect(inA('First npm run check, then npm run chek.')).toEqual(['docs/A.md:1 there is no script "chek"']);
  });

  it('may be one of its own in the README of a package', () => {
    expect(problemsOf({ 'apps/server/README.md': '`npm run cli`, `npm run check`' })).toEqual([]);
  });

  it('never fetches the program of a stranger who has the same name, not even in a task', () => {
    expect(inA('`npx @biomejs/biome check a.ts`, `npx vitest run`')).toEqual([]);
    expect(problemsOf({ 'tasks/T-101-dig.md': 'First\n`npx --yes biome check a.ts`' })).toEqual([
      'tasks/T-101-dig.md:2 "npx biome" fetches the program of a stranger when nothing is installed: npx @biomejs/biome',
    ]);
  });

  it('may be new in a task or old in the journal, and <name> stands for any', () => {
    const text = '`npm run draw`';
    expect(problemsOf({ 'tasks/T-101-dig.md': text, 'docs/journal/2026-12-29-a.md': text })).toEqual([]);
    expect(problemsOf({ 'tasks/README.md': text, 'docs/journal/README.md': text })).toHaveLength(2);
    expect(inA('`npm run <name>`, `npm run …`')).toEqual([]);
  });
});

describe('a path in backticks', () => {
  it('that begins at the root has to be there, also inside of a command', () => {
    expect(inA('`tools/dig.mjs`, `node tools/dig.mjs --deep`, `tools/dig.mjs:12`, `docs/B.md#well`')).toEqual([]);
    expect(inA('`tools/`, `apps/server/`, `sh -c "node tools/dig.mjs"`, `tools/dig.mjs, tools/dig.mjs.`')).toEqual([]);
    expect(inA('In `src/dig.ts` and in tools/none.mjs')).toEqual([]);
    expect(inA('Text `node tools/dig.mjs\ntools/dog.mjs --deep` and\n`docs/C.md`')).toEqual([
      'docs/A.md:2 there is no "tools/dog.mjs"',
      'docs/A.md:3 there is no "docs/C.md"',
    ]);
  });

  it('may be something that git ignores: settings and built things', () => {
    expect(inA('`infra/secrets/production/`, `infra/secrets`')).toEqual([]);
  });

  it('may stand for many files, or for an example in a code fence', () => {
    expect(inA('`tools/*.mjs`, `tools/<name>.mjs`, `tools/{a,b}.mjs`, `tools/…`')).toEqual([]);
    expect(inA('```ts\n// `tools/none.mjs`\n```')).toEqual([]);
  });

  it('may be new in a task and gone in the journal', () => {
    const text = '`tools/none.mjs`';
    expect(problemsOf({ 'tasks/T-101-dig.md': text, 'docs/journal/2026-12-29-a.md': text })).toEqual([]);
  });
});

it('names everything in the order in which it stands there', () => {
  expect(inA('`docs/C.md`\n[c](C.md)\nnpm run chek\n[here](#none)')).toEqual([
    'docs/A.md:1 there is no "docs/C.md"',
    'docs/A.md:2 the link to "C.md" leads nowhere',
    'docs/A.md:3 there is no script "chek"',
    'docs/A.md:4 docs/A.md has no heading "#none"',
  ]);
});

describe('a repository', () => {
  const folder = mkdtempSync(join(tmpdir(), 'documents-'));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));
  const put = (file: string, text: string) => {
    mkdirSync(dirname(join(folder, file)), { recursive: true });
    writeFileSync(join(folder, file), text);
  };

  it('is what git has or would take, whatever is built or thrown away on this machine', () => {
    put('.gitignore', 'site/\n*.env\n');
    put('package.json', '{ "scripts": { "check": "true" } }');
    put('apps/server/package.json', '{ "name": "@game/server", "scripts": { "cli": "true" } }');
    put('packages/glb/package.json', '{ "name": "@game/glb" }');
    put('gone/A.md', 'Old');
    gitIn(folder)('init', '--quiet');
    gitIn(folder)('add', '.');
    rmSync(join(folder, 'gone/A.md'));
    put('site/index.md', 'Built');
    put('docs/new.md', 'New');

    const { files, read, exists, ignored, scripts } = repository(folder);
    expect(files).toEqual(['docs/new.md']);
    expect(read('docs/new.md')).toBe('New');
    const there = ['.', 'apps/server', 'docs', 'docs/new.md', 'tasks/unfinished'];
    expect([...there, 'gone', 'gone/A.md', 'site', 'site/index.md'].filter((path) => exists(path))).toEqual(there);
    // also when it is not there: otherwise only a fresh copy would find a problem
    expect([...new Set(ignored(['site', 'infra/site', 'infra/none.env', 'docs/none']))]).toEqual([
      'site',
      'infra/site',
      'infra/none.env',
    ]);
    expect([ignored([]), ignored(['docs/none'])]).toEqual([[], []]);
    expect(scripts).toEqual({
      '': ['check'],
      '@game/server': ['cli'],
      'apps/server': ['cli'],
      '@game/glb': [],
      'packages/glb': [],
    });
  });

  it('like this one promises nothing that is not there', () => {
    const here = repository();
    expect(here.files).toContain('AGENTS.md');
    expect(documentProblems(here)).toEqual([]);
  });
});
