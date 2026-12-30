/**
 * Fails when a library that watches people, a permission nobody decided on or a usage report sneaks into the app.
 * Needs no phone and no Android or Apple tools, so it runs on every change:
 *
 *   node apps/mobile/scripts/check-privacy.mjs
 *
 * tools/native-privacy.mjs looks into the finished app later. The rules are the same: apps/mobile/privacy-rules.json.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const { isTracker, packagesOf } = await tsImport('./privacy/trackers.ts', import.meta.url);
const { broughtByLibraries, deafSwitches } = await tsImport('./privacy/library-manifests.ts', import.meta.url);
const { androidProblems, iosProblems, sourceProblems } = await tsImport('./privacy/problems.ts', import.meta.url);

const app = fileURLToPath(new URL('..', import.meta.url));
const root = join(app, '..', '..');
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** The settings of both native projects after all plugins had their turn. location: 'adult' or 'off'. */
function nativeConfig(location) {
  const expo = createRequire(join(app, 'package.json')).resolve('expo/bin/cli');
  const out = execFileSync(process.execPath, [expo, 'config', '--type', 'introspect', '--json'], {
    cwd: app,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    env: { ...process.env, LOCATION: location, EXPO_NO_TELEMETRY: '1' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  // plugins may talk before the result
  return JSON.parse(out.slice(out.indexOf('\n{') + 1));
}

function sources() {
  const files = readdirSync(join(app, 'src'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(ts|tsx|js|mjs)$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));
  return new Map(files.map((path) => [relative(app, path).split(sep).join('/'), readFileSync(path, 'utf8')]));
}

const rules = read(join(app, 'privacy-rules.json'));
const packages = packagesOf(read(join(root, 'package-lock.json')), 'apps/mobile');
// what we have written ourselves is linked without a line in any package.json
for (const { name } of readdirSync(join(app, 'modules'), { withFileTypes: true }).filter((one) => one.isDirectory()))
  packages.set(`modules/${name}`, `apps/mobile/modules/${name}`);
const problems = [...packages.keys()].filter(isTracker).map((name) => `contains the library ${name}`);
const brought = broughtByLibraries(root, packages);
const deaf = deafSwitches(
  root,
  packages,
  read(join(app, 'package.json')).expo?.autolinking?.android?.buildFromSource ?? [],
);
for (const location of ['adult', 'off']) {
  const config = nativeConfig(location);
  problems.push(
    ...androidProblems(config, brought, rules.android, location === 'adult', deaf).map((text) => `Android ${text}`),
    ...iosProblems(config, rules.ios).map((text) => `iOS ${text}`),
  );
}
problems.push(...sourceProblems(sources()).map((text) => `source ${text}`));

const mark = process.env.GITHUB_ACTIONS ? '::error::' : '  ';
for (const problem of new Set(problems)) console.error(`${mark}${problem}`);
if (problems.length) process.exit(1);
console.log(
  `privacy: ${packages.size} libraries, both platforms, with and without location: nothing to complain about`,
);
