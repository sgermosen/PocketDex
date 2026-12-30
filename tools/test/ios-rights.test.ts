/** tools/release/ios-rights.sh with stand-ins for the two programs that only a Mac has: does an app that has forgotten its rights stay here? */
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../release/ios-rights.sh', import.meta.url));
const ATTEST = 'com.apple.developer.devicecheck.appattest-environment';
let folder: string;

/** Here a signature is a file in the app, and both kinds of files are JSON already. */
const PROGRAMS = {
  codesign: `for last; do :; done
case $1 in
  -d) cat "$last/signature" ;;
  *) echo "$last" >>"$CALLS"; [ "$4" != --entitlements ] || cp "$5" "$last/signature" ;;
esac`,
  plutil: 'for last; do :; done; cat "$last"',
};

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'game-ios-rights-'));
  mkdirSync(join(folder, 'Game.app/Frameworks/Engine.framework'), { recursive: true });
  mkdirSync(join(folder, 'bin'));
  for (const [name, text] of Object.entries(PROGRAMS)) {
    writeFileSync(join(folder, 'bin', name), `#!/bin/sh\n${text}\n`);
    chmodSync(join(folder, 'bin', name), 0o755);
  }
  writeFileSync(join(folder, 'asked.entitlements'), JSON.stringify({ [ATTEST]: 'production' }));
  writeFileSync(join(folder, 'Game.app/signature'), '');
  return () => rmSync(folder, { recursive: true, force: true });
});

const run = (doing: string) => {
  const env = { ...process.env, PATH: `${join(folder, 'bin')}:${process.env.PATH}`, CALLS: join(folder, 'calls') };
  const { status, stdout, stderr } = spawnSync('sh', [script, doing, 'Game.app', 'asked.entitlements'], {
    cwd: folder,
    encoding: 'utf8',
    env,
  });
  return { code: status, out: stdout + stderr };
};

it.each([
  ['has none at all', ''],
  ['has only those of the profile', JSON.stringify({ 'application-identifier': 'TEAM.game' })],
  ['asks for the wrong door', JSON.stringify({ [ATTEST]: 'development' })],
])('keeps an app here that %s', (_, signature) => {
  writeFileSync(join(folder, 'Game.app/signature'), signature);
  const { code, out } = run('check');
  expect(code).toBe(1);
  expect(out).toContain(`::error::The signature of the finished app does not contain ${ATTEST}`);
});

it('lets an app go that has them, whatever the store has added', () => {
  writeFileSync(
    join(folder, 'Game.app/signature'),
    JSON.stringify({ 'beta-reports-active': true, [ATTEST]: 'production' }),
  );
  expect(run('check')).toEqual({ code: 0, out: `The finished app may ask for: ${ATTEST}\n` });
});

it('gives them to an app without a signature, from the inside out', () => {
  expect(run('give').code).toBe(0);
  expect(readFileSync(join(folder, 'calls'), 'utf8')).toBe('Game.app/Frameworks/Engine.framework\nGame.app\n');
  expect(run('check').code).toBe(0);
});
