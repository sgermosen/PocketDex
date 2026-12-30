/** Scratch for T-221: do two machines draw the same bytes? Writes down what the machine of GitHub has built. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

interface Entry {
  kind: string;
  id: string;
  key: string;
  sha256: string;
  picture?: { sha256: string };
  mist?: { sha256: string };
}
const at = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));

test('hashes', () => {
  const { assets } = JSON.parse(readFileSync(at('build/assets/index.json'), 'utf8')) as { assets: Entry[] };
  const lines = assets.map((a) =>
    [`${a.kind}/${a.id}`, a.key, a.sha256, a.picture?.sha256 ?? '-', a.mist?.sha256 ?? '-'].join(' '),
  );
  mkdirSync(at('.shots/try-hashes'), { recursive: true });
  writeFileSync(at('.shots/try-hashes/index.txt'), `${[`# ${cpus()[0]?.model}`, ...lines].join('\n')}\n`);
  expect(assets.length).toBeGreaterThan(100);
});
