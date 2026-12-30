/** The first start of production, and every new version after it, with stand-ins for Docker: what do setup.sh and deploy.sh tell the owner? */
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';

const source = fileURLToPath(new URL('../../infra/', import.meta.url));
const example = readFileSync(join(source, 'production.env.example'), 'utf8');
const PUBLISHED = 'ghcr.io/owner/repo/server:1.2.0';
let folder: string;

/** Writes down what it was asked. ONLINE: the registry gives the image. LOCAL: this machine has one of that name already. */
const docker = `echo "$*" >>"$CALLS"
case "$*" in
  *--services*) echo server-1 ;;
  pull*) [ "$ONLINE" = yes ] ;;
  'image inspect mirabrilla-backup') ;;
  'image inspect'*) [ "$LOCAL" = yes ] || [ "$ONLINE" = yes ] ;;
esac`;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'game-first-start-'));
  for (const name of ['infra', 'bin']) mkdirSync(join(folder, name));
  for (const name of ['deploy.sh', 'setup.sh', 'stack.sh'])
    copyFileSync(join(source, name), join(folder, 'infra', name));
  writeFileSync(join(folder, 'bin/docker'), `#!/bin/sh\n${docker}\n`);
  chmodSync(join(folder, 'bin/docker'), 0o755);
  return () => rmSync(folder, { recursive: true, force: true });
});

const run = (command: string[], settings: string, { online = 'yes', local = 'no' } = {}) => {
  const calls = join(folder, 'calls');
  const file = join(folder, 'infra/production.env');
  writeFileSync(calls, '');
  writeFileSync(file, settings);
  const stage = { PATH: `${join(folder, 'bin')}:${process.env.PATH}`, CALLS: calls, ONLINE: online, LOCAL: local };
  const [script = '', ...rest] = command;
  const { status, stdout, stderr } = spawnSync('sh', [join(folder, 'infra', script), ...rest], {
    encoding: 'utf8',
    env: { ...process.env, ...stage },
  });
  const image = /^SERVER_IMAGE=(.*)$/m.exec(readFileSync(file, 'utf8'))?.[1];
  return { code: status, out: stdout + stderr, image, calls: readFileSync(calls, 'utf8') };
};

describe('setup.sh production', () => {
  const filledIn = {
    ADMIN_NETWORKS: '203.0.113.7/32',
    SERVER_IMAGE: PUBLISHED,
    MAIL_FROM: 'Mirabrilla <hello@our-game.test>',
    CHECK_PING_URL: 'https://alarm.test/1',
  };
  const write = (values: Record<string, string>) =>
    Object.entries(values).reduce(
      (text, [name, value]) => text.replace(new RegExp(`^${name}=.*$`, 'm'), () => `${name}=${value}`),
      example,
    );
  const missing = (settings: string) =>
    (Object.keys(filledIn) as Array<keyof typeof filledIn>).filter((name) =>
      run(['setup.sh', 'production'], settings).out.includes(`\n  ${name} in infra/production.env`),
    );

  it('does not say "you can start it" as long as one of these values is the example', () => {
    expect(missing(example)).toEqual(Object.keys(filledIn));
    expect(missing(write(filledIn))).toEqual([]);
  });

  it.each(Object.keys(filledIn))('names %s when only this one is empty', (name) => {
    expect(missing(write({ ...filledIn, [name]: '' }))).toEqual([name]);
  });
});

describe('deploy.sh', () => {
  const old = `SERVER_IMAGE=${PUBLISHED.replace('1.2.0', '1.1.0')}\n`;
  const deploy = (image: string, machine: { online?: string; local?: string }) =>
    run(['deploy.sh', image], old, machine);

  it('takes the image of the registry, also when this machine has built one of the same name', () => {
    const { code, calls, image } = deploy(PUBLISHED, { local: 'yes' });
    expect(calls).toContain(`pull --quiet ${PUBLISHED}`);
    expect({ code, image }).toEqual({ code: 0, image: PUBLISHED });
  });

  it('goes back to an older version without the registry, and says so', () => {
    const { code, out, image } = deploy(PUBLISHED, { online: 'no', local: 'yes' });
    expect({ code, image }).toEqual({ code: 0, image: PUBLISHED });
    expect(out).toContain(`The registry did not give ${PUBLISHED}`);
  });

  it('changes nothing when there is no such image anywhere', () => {
    const { code, out, image, calls } = deploy(PUBLISHED, { online: 'no' });
    expect({ code, image: `SERVER_IMAGE=${image}\n` }).toEqual({ code: 1, image: old });
    expect(out).toContain(`There is no image ${PUBLISHED}`);
    expect(calls).not.toContain('backup run');
  });

  it('asks no registry for a name that only this machine knows', () => {
    const { code, calls } = deploy('mirabrilla-server', { local: 'yes' });
    expect(calls).not.toContain('pull');
    expect(code).toBe(0);
  });
});
