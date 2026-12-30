/** The first start of production, and every new version after it, with stand-ins for Docker: what do setup.sh and deploy.sh tell the owner? */
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';

const source = fileURLToPath(new URL('../../infra/', import.meta.url));
const example = readFileSync(join(source, 'production.env.example'), 'utf8');
const PUBLISHED = 'ghcr.io/owner/repo/server:1.2.0';
let folder: string;

/**
 * Writes down what it was asked. ONLINE: the registry gives the image. LOCAL: this machine has one of that name already.
 * FULL: its disk is full. SICK: this server does not become healthy. ENDS: the signal that everybody gets while the first
 * server starts, HUP when the connection breaks, INT for Ctrl+C.
 */
const docker = `echo "$*" >>"$CALLS"
case "$*" in
  *--services*) printf 'server-1\\nserver-2\\n' ;;
  *--force-recreate*)
    [ -z "$ENDS" ] || case "$*" in *server-1) kill -s "$ENDS" 0 ;; esac
    case "$*" in *"$SICK") grep -q "server:1.2.0" infra/production.env production.env 2>/dev/null && exit 1 ;; esac ;;
  *'backup run') [ "$FULL" != yes ] ;;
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

interface Machine {
  online?: string;
  local?: string;
  full?: string;
  sick?: string;
  ends?: 'HUP' | 'INT';
}

const prepare = (settings: string, { online = 'yes', local = 'no', full = 'no', sick = 'nobody', ends }: Machine) => {
  const calls = join(folder, 'calls');
  const file = join(folder, 'infra/production.env');
  writeFileSync(calls, '');
  writeFileSync(file, settings);
  const stage = {
    PATH: `${join(folder, 'bin')}:${process.env.PATH}`,
    CALLS: calls,
    ONLINE: online,
    LOCAL: local,
    FULL: full,
    SICK: sick,
    ENDS: ends ?? '',
  };
  const read = () => ({
    image: /^SERVER_IMAGE=(.*)$/m.exec(readFileSync(file, 'utf8'))?.[1],
    calls: readFileSync(calls, 'utf8'),
  });
  return { env: { ...process.env, ...stage }, read };
};

const run = ([script = '', ...rest]: string[], settings: string, machine: Machine = {}) => {
  const { env, read } = prepare(settings, machine);
  const { status, stdout, stderr } = spawnSync('sh', [join(folder, 'infra', script), ...rest], {
    encoding: 'utf8',
    env,
  });
  return { code: status, out: stdout + stderr, ...read() };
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

  it('says how to write a name with capital letters, and that a name without a version is none', () => {
    const say = (SERVER_IMAGE: string) => run(['setup.sh', 'production'], write({ ...filledIn, SERVER_IMAGE })).out;
    expect(say('ghcr.io/Owner/RePo/server:1.2.0-RC1')).toContain('Write ghcr.io/owner/repo/server:1.2.0-RC1\n');
    expect(say('ghcr.io/owner/repo/server')).toContain('has no version. Write ghcr.io/owner/repo/server:1.0.0\n');
  });

  it('names every empty line of the stores by its own name', () => {
    const { out } = run(
      ['setup.sh', 'production'],
      write({ APPLE_TEAM_ID: 'ABCDE12345', GOOGLE_CERT_SHA256: 'AB:CD' }),
    );
    expect([...out.matchAll(/^ {2}((?:APPLE|GOOGLE)_\w+) in /gm)].map(([, name]) => name)).toEqual([
      'APPLE_APP_ID',
      'APPLE_API_ISSUER_ID',
      'APPLE_API_KEY_ID',
      'GOOGLE_PUBSUB_AUDIENCE',
      'GOOGLE_PUBSUB_ACCOUNT',
    ]);
  });

  it('notices the private key of the backups on the machine that it has to protect against', () => {
    run(['setup.sh', 'production'], example);
    writeFileSync(join(folder, 'infra/secrets/production/backup_public_key'), 'AGE-SECRET-KEY-1INVENTED\n');
    expect(run(['setup.sh', 'production'], example).out).toContain('backup_public_key holds the PRIVATE key');
  });
});

describe('deploy.sh', () => {
  const old = `SERVER_IMAGE=${PUBLISHED.replace('1.2.0', '1.1.0')}\n`;
  const deploy = (image: string, machine: Machine) => run(['deploy.sh', image], old, machine);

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

  it('asks nobody for a name with capital letters, and says the right one', () => {
    const { code, out, image, calls } = deploy('ghcr.io/Owner/repo/server:1.2.0', {});
    expect({ code, image: `SERVER_IMAGE=${image}\n` }).toEqual({ code: 1, image: old });
    expect(out).toContain(`Try: sh infra/deploy.sh ${PUBLISHED}\n`);
    expect(calls).not.toContain('pull');
  });

  it('touches no server when the disk is too full for a backup, and says so', () => {
    const { code, out, image, calls } = deploy(PUBLISHED, { full: 'yes' });
    expect({ code, image: `SERVER_IMAGE=${image}\n` }).toEqual({ code: 1, image: old });
    expect(out).toContain('Nothing has changed, ghcr.io/owner/repo/server:1.1.0 goes on. Is the disk full?');
    expect(calls).not.toMatch(/migrate|--force-recreate/);
  });

  describe('when somebody is gone in the middle of it', () => {
    /** As in a terminal: everybody in it gets the signal. listens: whether anybody still reads the words. */
    const leave = async (machine: Machine, listens: boolean) => {
      const { env, read } = prepare(old, machine);
      const update = spawn('sh', [join(folder, 'infra/deploy.sh'), PUBLISHED], { env, detached: true });
      let out = '';
      for (const words of [update.stdout, update.stderr])
        if (listens) words.on('data', (part) => (out += part));
        else words.destroy();
      const [code] = await once(update, listens ? 'close' : 'exit');
      const started = read().calls.match(/(?<=--force-recreate.*)server-\d$/gm);
      return { code, out, started, image: read().image };
    };

    it('goes on to the last server, because the connection only took the words along', async () => {
      const { code, started, image } = await leave({ ends: 'HUP' }, false);
      expect({ code, started, image }).toEqual({ code: 0, started: ['server-1', 'server-2'], image: PUBLISHED });
    });

    it('also finds the way back alone when the new version is ill', async () => {
      const { started, image } = await leave({ ends: 'HUP', sick: 'server-2' }, false);
      expect(started).toEqual(['server-1', 'server-2', 'server-1', 'server-2']);
      expect(`SERVER_IMAGE=${image}\n`).toBe(old);
    });

    // Linux has it, a Mac does not. The machine of the families is a Linux
    it.runIf(spawnSync('flock', ['--version']).status === 0)('lets nobody begin a second one meanwhile', () => {
      const { env, read } = prepare(old, {});
      const infra = join(folder, 'infra');
      const second = ['sh', join(infra, 'deploy.sh'), PUBLISHED];
      const { status, stderr } = spawnSync('flock', [infra, ...second], { encoding: 'utf8', env });
      expect({ status, calls: read().calls }).toEqual({ status: 1, calls: '' });
      expect(stderr).toContain('An update is still going on');
    });

    it('says which way leads on and which one back after Ctrl+C', async () => {
      const { code, out, started } = await leave({ ends: 'INT' }, true);
      expect({ code, started }).toEqual({ code: 130, started: ['server-1'] });
      expect(out).toContain(`The way on: sh infra/deploy.sh ${PUBLISHED}. The way back: sh infra/deploy.sh ghcr.io`);
    });
  });

  it('asks no registry for a name that only this machine knows', () => {
    const { code, calls } = deploy('mirabrilla-server', { local: 'yes' });
    expect(calls).not.toContain('pull');
    expect(code).toBe(0);
  });
});
