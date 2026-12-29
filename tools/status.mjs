/**
 * `npm run status`: where this project stands, measured from the code and never from memory.
 * The first command of everybody who continues the work of somebody else. Needs no `npm ci`: node tools/status.mjs
 *   --details    names everything that is missing
 *   --offline    does not ask GitHub whether there is news
 *   --write      renews the table in docs/MASTER_PLAN.md
 *   --json       the same for programs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { free, readTasks, silentFor } from './tasks.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

const withoutComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const all = (source, pattern) => [...source.matchAll(pattern)].map((m) => m[1]);
/** The text between two marks. The second one is looked for behind the first. */
function between(source, from, to) {
  const start = source.indexOf(from);
  if (start < 0) return '';
  const end = source.indexOf(to, start + from.length);
  return source.slice(start, end < 0 ? undefined : end);
}

/** What is planned and what is there. Every row reads the plan from the contracts and the rest from the code. */
export function measure(root = ROOT) {
  const read = (file) => (existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : '');
  const list = (folder) =>
    existsSync(join(root, folder))
      ? readdirSync(join(root, folder), { withFileTypes: true, recursive: true })
          .filter((f) => f.isFile())
          .map((f) => join(f.parentPath, f.name))
      : [];
  const code = (folder) => list(folder).filter((f) => /\.tsx?$/.test(f));
  const together = (files) => files.map((f) => withoutComments(readFileSync(f, 'utf8'))).join('\n');

  const app = 'apps/mobile/src';
  const plannedScreens = all(
    withoutComments(between(read(`${app}/contracts/nav.ts`), 'export interface Screens {', '\n}')),
    /^ {2}(\w+)\??: /gm,
  ).filter((id) => id !== 'gallery');
  const register = withoutComments(read(`${app}/features/index.ts`));
  const features = existsSync(join(root, app, 'features'))
    ? readdirSync(join(root, app, 'features'), { withFileTypes: true }).filter((f) => f.isDirectory())
    : [];
  const screens = features
    .filter((f) => f.name !== 'gallery' && register.includes(`./${f.name}/index.ts`))
    .flatMap((f) => all(withoutComments(read(`${app}/features/${f.name}/index.ts`)), /^\s+(\w+):\s*\{\s*component:/gm));

  const stage = read(`${app}/contracts/stage.ts`);
  const plannedScenes = all(between(stage, 'export type StageScene =', ';\n'), /kind: '(\w+)'/g).filter(
    (kind) => kind !== 'empty',
  );
  const scenes = all(withoutComments(read(`${app}/stage/Root.tsx`)), /case '(\w+)':/g);
  const plannedRoom = all(between(stage, 'export type ArMode =', ';\n'), /mode: '(\w+)'/g);
  const room = together(code(`${app}/stage`)).includes('ViroARSceneNavigator')
    ? all(together(code(`${app}/stage/ar`)), /case '(\w+)':/g)
    : [];

  const plannedRoutes = all(
    between(read('packages/core/src/routes.ts'), 'export interface ApiRoutes {', '\n}'),
    /^ {2}'([A-Z]+ [^']+)'/gm,
  );
  const server = together(code('apps/server/src'));
  const routes = all(server, /\.route\(\s*'([A-Z]+ [^']+)'/g);

  const content = code('packages/content/src/realms')
    .concat(code('packages/content/src/festivals'))
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n');
  const recipes = (kind) =>
    list(`packages/content/looks/${kind}`)
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.split(/[\\/]/).at(-1).replace('.json', ''));

  const texts = (language) =>
    existsSync(join(root, 'packages/i18n/src', language))
      ? readdirSync(join(root, 'packages/i18n/src', language))
          .filter((f) => f !== 'index.ts')
          .map((f) => [f.replace('.ts', ''), read(`packages/i18n/src/${language}/${f}`)])
      : [];
  const written = texts('en')
    .filter(([, source]) => !/= \{\s*\} as const/.test(source))
    .map(([name]) => name);

  const row = (id, name, planned, there) => {
    const plan = [...new Set(planned)];
    const missing = plan.filter((x) => !there.includes(x));
    return { id, name, planned: plan.length, there: plan.length - missing.length, missing };
  };
  return [
    row('screens', 'Screens of the app', plannedScreens, screens),
    row(
      'texts',
      'Text files of the screens (English, then Spanish)',
      texts('en').map(([name]) => name),
      written,
    ),
    row('scenes', '3D scenes', plannedScenes, scenes),
    row('room', 'Views in the real room (AR)', plannedRoom, room),
    row('routes', 'Routes of the server', plannedRoutes, routes),
    row('live', 'Live line for family parties', ['/v1/ws'], server.includes("'/v1/ws'") ? ['/v1/ws'] : []),
    row(
      'creatures',
      '3D recipes of the creatures',
      all(content, /\bid: '([a-z0-9-]+)',\s*name: [^\n]*\btint:/g),
      recipes('creatures'),
    ),
    row('props', '3D recipes of the scenery', all(content, /\{ id: '([a-z0-9-]+)', on: '/g), recipes('props')),
  ];
}

const git = (...args) => {
  try {
    return execFileSync('git', args, {
      cwd: ROOT,
      encoding: 'utf8',
      timeout: 15_000,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
};

function branch(offline) {
  const shared = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).config.branch;
  const here = git('rev-parse', '--abbrev-ref', 'HEAD');
  const asked = !offline && git('fetch', '--quiet', 'origin', shared) !== null;
  const [ahead, behind] = (git('rev-list', '--left-right', '--count', `HEAD...origin/${shared}`) ?? '')
    .split(/\s+/)
    .map(Number);
  const changed = (git('status', '--porcelain') ?? '').split('\n').filter(Boolean).length;
  return { shared, here, asked, ahead, behind, changed };
}

/** The newest pages first. A page is called <date>-<letter>.md, see docs/journal/README.md. */
export function journal(root = ROOT) {
  const folder = join(root, 'docs/journal');
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((f) => /^\d{4}-\d\d-\d\d-[a-z]+\.md$/.test(f))
    .sort()
    .reverse()
    .map((file) => {
      const text = readFileSync(join(folder, file), 'utf8');
      return {
        file: `docs/journal/${file}`,
        title: /^# (.*)$/m.exec(text)?.[1] ?? file,
        next: between(text, '\n## Next\n', '\n## ').replace('\n## Next\n', '').trim(),
      };
    });
}

const percent = (r) => (r.planned ? Math.floor((100 * r.there) / r.planned) : 100);
/** For docs/MASTER_PLAN.md, where people look who do not run commands. */
export const table = (rows, tasks) =>
  [
    '| Part | There | Planned | |',
    '|---|---|---|---|',
    ...rows.map(
      (r) => `| ${r.name} | ${r.there} | ${r.planned} | ${r.missing.length ? `${percent(r)} %` : 'complete'} |`,
    ),
    `| Tasks | ${tasks.filter((t) => t.status === 'done').length} | ${tasks.length} | ${tasks.filter((t) => t.status === 'taken').length} in work |`,
  ].join('\n');

function print({ rows, tasks, pages, tree }, details) {
  const line = (label, text) => console.log(`${label.padEnd(10)} ${text}`);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  if (tree.here !== tree.shared) {
    line('BRANCH', `You are on "${tree.here}". Everybody works on "${tree.shared}":`);
    line('', `git fetch origin ${tree.shared} && git switch ${tree.shared}`);
  } else line('branch', `${tree.shared}, the one for everybody`);
  if (tree.behind) line('', `${plural(tree.behind, 'commit')} on GitHub that you do not have: git pull --no-rebase`);
  if (tree.ahead) line('', `${plural(tree.ahead, 'commit')} that only exist here: git push`);
  if (tree.changed) line('', `${plural(tree.changed, 'changed file')} not committed`);
  if (!tree.asked) line('', 'GitHub was not asked for news');

  console.log('');
  for (const r of rows) {
    line(r.id, `${String(r.there).padStart(3)} of ${String(r.planned).padEnd(4)} ${r.name}`);
    if (details && r.missing.length) line('', `    missing: ${r.missing.join(', ')}`);
  }

  console.log('');
  const taken = tasks.filter((t) => t.status === 'taken');
  if (!taken.length) line('in work', 'nothing');
  for (const t of taken) {
    const silent = silentFor(t);
    const note = silent.hours >= 12 ? `silent for ${silent.text}: may be taken over` : `last sign ${silent.text} ago`;
    line('in work', `${t.id} ${t.title} · ${t.by} · ${note}`);
  }
  const open = tasks.filter((t) => t.tier !== 'human' && free(t, tasks));
  for (const t of open.slice(0, 5)) line('next', `${t.id} ${t.title} · ${t.tier} · ${t.size}`);
  const people = tasks.filter((t) => t.tier === 'human' && t.status !== 'done').length;
  line('', `${plural(open.length, 'free task')}, ${people} for people: npm run tasks`);

  console.log('');
  for (const page of pages.slice(0, 3)) line('journal', `${page.file} · ${page.title}`);
  if (pages[0]?.next) console.log(`\nThe last one left this for the next one:\n${pages[0].next}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const has = (name) => process.argv.includes(name);
  const state = { rows: measure(), tasks: readTasks(), pages: journal(), tree: branch(has('--offline')) };
  if (has('--json')) console.log(JSON.stringify(state, null, 2));
  else print(state, has('--details'));
  if (has('--write')) {
    const plan = join(ROOT, 'docs/MASTER_PLAN.md');
    const [from, to] = ['<!-- status:start -->', '<!-- status:end -->'];
    const text = readFileSync(plan, 'utf8');
    const fresh = text.replace(between(text, from, to), `${from}\n${table(state.rows, state.tasks)}\n`);
    if (fresh !== text) writeFileSync(plan, fresh);
  }
}
