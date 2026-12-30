/** Scratch for T-141: does a real Docker give the models back byte for byte? Builds the real image, puts it into a registry of its own, takes them out again. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { fetchPublished } from '../tools/last-release.mjs';

const docker = (...args: string[]): string =>
  execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1e9 }).trim();
const hash = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex');

interface Entry {
  file: string;
  sha256: string;
  picture?: Entry;
  mist?: Entry;
}

test('the models come out of a published image byte for byte', () => {
  test.setTimeout(25 * 60_000);
  const image = 'localhost:5000/somebody/game/server';
  docker('run', '--detach', '--publish', '5000:5000', 'registry:2');
  docker('build', '--quiet', '--file', 'infra/docker/server.Dockerfile', '--tag', `${image}:1.0.0`, '.');
  docker('push', '--quiet', `${image}:1.0.0`);
  docker('rmi', `${image}:1.0.0`);
  const folder = join(mkdtempSync(join(tmpdir(), 'published-')), 'assets');
  const say = (line: string) => console.log(line);
  const started = Date.now();
  expect(fetchPublished({ image, tags: ['v1.0.0', 'v1.1.0', 'v2.0.0'], own: 'v1.1.0', folder, say })).toBe('1.0.0');
  const { assets } = JSON.parse(readFileSync(join(folder, 'index.json'), 'utf8')) as { assets: Entry[] };
  const files = assets.flatMap(({ picture, mist, ...model }) => [model, picture, mist]).filter((one) => one !== undefined);
  const wrong = files.filter(({ file, sha256 }) => hash(join(folder, file)) !== sha256);
  console.log(`${files.length} files in ${Math.round((Date.now() - started) / 1000)} s, ${wrong.length} of them wrong`);
  expect(files.length).toBeGreaterThan(1000);
  expect(wrong).toEqual([]);
  expect(hash(join(folder, 'index.json'))).toBe(hash('build/assets/index.json'));
  // only the registry is left
  expect(docker('ps', '--all', '--quiet').split('\n')).toHaveLength(1);
});
