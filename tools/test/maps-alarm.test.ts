/** Production has its maps in a folder. Who notices that it was forgotten? infra/setup.sh before the first start, and then infra/check.sh every five minutes. */
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, expect, it } from 'vitest';

const source = fileURLToPath(new URL('../../infra/', import.meta.url));
const example = readFileSync(join(source, 'production.env.example'), 'utf8');
let folder: string;
/** The folder with the maps, as the server sees it. */
let maps: string;

/**
 * Stand-ins for the programs of the machine. What docker executes in the server runs here, with the maps of the test, and like docker it takes
 * quotes and remarks out of the settings.
 */
const programs = {
  docker: `case "$*" in
  *--services*) echo server-1 ;;
  *' exec '*)
    for command; do :; done
    ATLAS_PROVIDER=$(sed -n 's/^ATLAS_PROVIDER=//p' "$SETTINGS" | sed 's/ #.*//' | tr -d '"' | tr -d "'") ATLAS_FILES_DIR=$MAPS sh -c "$command" ;;
  *) echo "server-1 $HEALTH" ;;
esac`,
  curl: 'exit 0',
  df: 'printf "Filesystem Blocks Used Available Capacity\\n/dev/sda 100 10 90 10%%\\n"',
};

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'game-maps-alarm-'));
  maps = join(folder, 'maps');
  for (const name of ['infra', 'bin']) mkdirSync(join(folder, name));
  for (const name of ['check.sh', 'setup.sh', 'stack.sh'])
    copyFileSync(join(source, name), join(folder, 'infra', name));
  for (const [name, text] of Object.entries(programs)) {
    writeFileSync(join(folder, 'bin', name), `#!/bin/sh\n${text}\n`);
    chmodSync(join(folder, 'bin', name), 0o755);
  }
  return () => rmSync(folder, { recursive: true, force: true });
});

const run = (script: string, settings: string, health = 'healthy') => {
  const file = join(folder, 'infra/production.env');
  writeFileSync(file, settings);
  const stage = { PATH: `${join(folder, 'bin')}:${process.env.PATH}`, MAPS: maps, HEALTH: health, SETTINGS: file };
  const { status, stdout, stderr } = spawnSync('sh', [join(folder, 'infra', script), 'production'], {
    encoding: 'utf8',
    env: { ...process.env, ...stage },
  });
  return { code: status, out: stdout + stderr };
};
const check = (provider: string, health?: string) => {
  const lines = ['DOMAIN=play.example.com', 'SITE_ADDRESS=http://127.0.0.1', `ATLAS_PROVIDER=${provider}`];
  return run('check.sh', [...lines, 'ATLAS_FILES_DIR=/data/maps'].join('\n'), health);
};
const PROBLEM =
  'PROBLEM  the folder with the maps is empty (ATLAS_FILES_DIR=/data/maps): docs/DEPLOYMENT.md, section 2.5\n';

it('check.sh raises the alarm when there is no folder, or nothing in it', () => {
  expect(check('files')).toEqual({ code: 1, out: PROBLEM });
  mkdirSync(join(maps, '12/2040'), { recursive: true });
  expect(check('files')).toEqual({ code: 1, out: PROBLEM });
  writeFileSync(join(maps, '12/2040/1300.json.gz'), '');
  expect(check('files')).toEqual({ code: 0, out: 'All well\n' });
});

it.each(['"files"', "'files'", 'files # maps'])(
  'check.sh asks the server and not the file, where it may say %s',
  (provider) => {
    expect(check(provider)).toEqual({ code: 1, out: PROBLEM });
  },
);

it('check.sh does not expect a folder when the maps are made one by one', () => {
  expect(check('overpass')).toEqual({ code: 0, out: 'All well\n' });
});

it('check.sh names one trouble only when the server itself is not there', () => {
  const { code, out } = check('files', 'starting');
  expect(code).toBe(1);
  expect(out).toMatch(/^PROBLEM {2}container server-1 is not healthy: .*\n$/);
});

it('setup.sh is content with the maps of the example, but not without the folder or with an invented town', () => {
  const missing = (settings: string) => run('setup.sh', settings).out.match(/^ {2}ATLAS_.*$/gm);
  expect(missing(example)).toBeNull();
  expect(missing(example.replace(/^ATLAS_FILES_DIR=.*$/m, 'ATLAS_FILES_DIR='))).toEqual([
    '  ATLAS_FILES_DIR in infra/production.env: the folder with the maps, /data/maps',
  ]);
  for (const provider of ['ATLAS_PROVIDER=synthetic', '#ATLAS_PROVIDER=files'])
    expect(missing(example.replace(/^ATLAS_PROVIDER=.*$/m, provider))?.join()).toContain('is an invented town');
});
