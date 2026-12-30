/**
 * What is planned and what is there: the plan is read from the contracts and the content, the rest from the code.
 * Nobody has to remember it or to write it down. `npm run status` shows it, `npm run tasks -- check` compares it with the backlog.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

const withoutComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const all = (source, pattern) => [...source.matchAll(pattern)].map((m) => m[1]);
/** The text between two marks. The second one is looked for behind the first. */
export function between(source, from, to) {
  const start = source.indexOf(from);
  if (start < 0) return '';
  const end = source.indexOf(to, start + from.length);
  return source.slice(start, end < 0 ? undefined : end);
}

/** One row per kind of part. `plan` has all names, `missing` those that nobody has built yet. */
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
  const plannedScenes = all(between(stage, 'export type StageScene =', '\n\n'), /kind: '(\w+)'/g).filter(
    (kind) => kind !== 'empty',
  );
  const scenes = all(withoutComments(read(`${app}/stage/Root.tsx`)), /case '(\w+)':/g);
  const plannedRoom = all(between(stage, 'export type ArMode =', '\n\n'), /mode: '(\w+)'/g);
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
  // the app looks for the well of a globe by the name of the globe, and shows a plain one when it is missing
  const wells = all(content, /\binRealm\('([a-z0-9-]+)',/g).map((globe) => `well-${globe}`);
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
    return { id, name, planned: plan.length, there: plan.length - missing.length, plan, missing };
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
    row(
      'props',
      '3D recipes of the scenery and the wells',
      [...all(content, /\{ id: '([a-z0-9-]+)', on: '/g), ...wells],
      recipes('props'),
    ),
  ];
}
