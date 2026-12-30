/** Models that have not changed stay byte for byte as the phones of the families have them: they are taken out of the last published image. */
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { fetchPublished, HERE, INSIDE, versions } from '../last-release.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (file: string) => readFileSync(join(root, file), 'utf8');

describe('the version that phones know', () => {
  const tags = ['v1.2.0', 'v1.10.0', 'v1.9.3', 'v2.0.0-rc1', 'vacation', 'v1.2'];

  it('is the newest one, by its numbers', () => {
    expect(versions(tags)).toEqual(['1.10.0', '1.9.3', '1.2.0']);
    expect(versions(tags, 'master')).toEqual(['1.10.0', '1.9.3', '1.2.0']);
    expect(versions([])).toEqual([]);
  });

  it('is never above our own, but may be our own: the apps are built after the server', () => {
    expect(versions(tags, 'v1.9.4')).toEqual(['1.9.3', '1.2.0']);
    expect(versions(tags, 'v1.10.0')).toEqual(['1.10.0', '1.9.3', '1.2.0']);
    expect(versions(tags, 'v1.0.0')).toEqual([]);
  });
});

describe('the folder in the image', () => {
  const [bin, images] = [mkdtempSync(join(tmpdir(), 'bin-')), mkdtempSync(join(tmpdir(), 'images-'))];
  const [folder, log] = [join(images, 'published'), join(images, 'log')];
  const path = process.env.PATH;
  const image = 'ghcr.io/somebody/game/server';
  let said: string[];
  const from = (...tags: string[]) => fetchPublished({ image, tags, own: '', folder, say: (line) => said.push(line) });
  const publish = (version: string, files: Record<string, string>) => {
    mkdirSync(join(images, version), { recursive: true });
    for (const [name, text] of Object.entries(files)) writeFileSync(join(images, version, name), text);
  };
  const calls = () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []);

  beforeAll(() => {
    // a pretend Docker: every image is a folder, and a container is called like its version
    const program = [
      '#!/bin/sh',
      `echo "$1" >> '${log}'`,
      'case "$1" in',
      `  create) version=\${3##*:}; [ -d "${images}/$version" ] || { echo 'Error: manifest unknown' >&2; exit 1; }; echo "$version" ;;`,
      `  cp) [ "\${2#*:}" = "${INSIDE}" ] && cp -R "${images}/\${2%%:*}" "$3" ;;`,
      'esac',
    ];
    writeFileSync(join(bin, 'docker'), program.join('\n'));
    chmodSync(join(bin, 'docker'), 0o755);
    process.env.PATH = `${bin}${delimiter}${path}`;
    publish('1.2.0', { 'index.json': 'the list of 1.2.0', 'otter.glb': 'a model' });
    publish('1.3.0', { 'readme.txt': 'an image that somebody has built by hand' });
  });
  afterAll(() => {
    process.env.PATH = path;
    for (const one of [bin, images]) rmSync(one, { recursive: true, force: true });
  });
  beforeEach(() => {
    said = [];
    rmSync(log, { force: true });
  });

  it('comes out of the newest image that has models, and leaves no container behind', () => {
    expect(from('v1.2.0', 'v1.4.0', 'v1.3.0')).toBe('1.2.0');
    expect(readFileSync(join(folder, 'index.json'), 'utf8')).toBe('the list of 1.2.0');
    expect(existsSync(join(folder, 'readme.txt'))).toBe(false);
    expect(calls()).toEqual(['create', 'create', 'cp', 'rm', 'create', 'cp', 'rm']);
    expect(said).toEqual([
      `${image}:1.4.0: Error: manifest unknown`,
      `${image}:1.3.0: there are no models in it`,
      expect.stringContaining('The models of 1.2.0 are here'),
    ]);
  });

  it('is empty for the first version of all, which is no reason to worry', () => {
    expect(from()).toBeUndefined();
    expect(calls()).toEqual([]);
    expect(said).toEqual([expect.stringContaining('No version was published before this one')]);
  });

  it('is empty when no image can be read, and then the page of the run warns', () => {
    from('v1.2.0');
    expect(from('v1.4.0', 'v1.3.0')).toBeUndefined();
    expect(existsSync(folder)).toBe(false);
    expect(said.at(-1)).toMatch(/^::warning title=Every family will load all models again::/);
  });
});

describe('a real release', () => {
  it('finds the folder where the image has it, and puts it where the factory looks', async () => {
    const image = read('infra/docker/server.Dockerfile');
    expect(image).toMatch(/^WORKDIR \/app$/m);
    expect(image).toContain('COPY --from=build /app/build/assets build/assets\n');
    expect(INSIDE).toBe('/app/build/assets');
    const { PUBLISHED } = await import('../../packages/creature-factory/src/node/paths.ts');
    expect(`${HERE}/`).toBe(PUBLISHED);
  });

  it('fetches it before it makes its own, a rehearsal does not', () => {
    const steps = read('.github/workflows/assets.yml').split(/^ {6}- /m);
    const place = (text: string) => steps.findIndex((step) => step.includes(text));
    expect(steps[place('node tools/last-release.mjs')]).toMatch(/^if: inputs\.environment != ''\n/);
    expect(place('node tools/last-release.mjs')).toBeLessThan(place('run: npm run assets'));
  });

  it('may read the images of this repository', () => {
    for (const file of ['containers.yml', 'release.yml']) {
      const job = read(`.github/workflows/${file}`).split(/^ {2}(?=[\w-]+:$)/m);
      expect(job.find((one) => one.includes('uses: ./.github/workflows/assets.yml'))).toContain('packages: read');
    }
  });
});
