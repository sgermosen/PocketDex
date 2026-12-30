import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { newKey, readKey, signed } from '../../packages/creature-factory/src/node/signing.ts';
import { bundleAssets, writeEmptyList } from '../bundle-assets.mjs';

let folder: string;
let assets: string;
let app: string;
const key = readKey(newKey());

function write(path: string, data: string): { path: string; sha256: string; bytes: number } {
  const file = join(assets, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
  return { path, sha256: createHash('sha256').update(data).digest('hex'), bytes: data.length };
}

/** Two creatures: one is part of the app, the other one belongs to a globe that is loaded later. */
function build(): void {
  const pip = ['pip.glb', 'pip.webp', 'pip.mist.webp'].map((name) => write(`creatures/${name}`, name));
  const well = [write('props/wishing-well.glb', 'well'), write('props/wishing-well.webp', 'picture')];
  const pop = [write('creatures/pop.glb', 'pop')];
  const packs = [
    { id: 'core', bytes: 0, files: [...pip, ...well] },
    { id: 'sea', bytes: 0, files: pop },
  ];
  write('manifest.json', JSON.stringify(signed(JSON.stringify({ version: '1', createdAt: 1, packs }), key)));
  const facts = { height: 0.5, bounds: { min: [0, 0, 0], max: [1, 1, 1] }, clips: { idle: 3 } };
  const models = ['pip', 'pop', 'wishing-well'].map((id) => ({ id, ...facts, triangles: 9 }));
  write('index.json', JSON.stringify({ key: key.publicKey, assets: models }));
  write('audio/tap-1.m4a', 'tap');
  write('audio/tap-2.m4a', 'tap tap');
  write('audio/song.m4a', 'la');
  const sounds = [
    { id: 'tap', file: 'tap-1.m4a', variations: ['tap-1.m4a', 'tap-2.m4a'], gainDb: -6 },
    { id: 'song', file: 'song.m4a', variations: ['song.m4a'], gainDb: 0 },
  ];
  write('audio/index.json', JSON.stringify(sounds));
}

const listing = (): string => readFileSync(join(app, 'src/generated/assets.ts'), 'utf8');

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'bundle-'));
  assets = join(folder, 'build');
  app = join(folder, 'app');
  mkdirSync(assets);
});
afterEach(() => rmSync(folder, { recursive: true }));

describe('bundle-assets', () => {
  it('copies the core pack and all sounds and names them in the code of the app', () => {
    build();
    expect(bundleAssets({ assets, app })).toEqual({ models: 2, images: 3, sounds: 3 });
    expect(readdirSync(join(app, 'assets/generated/models')).sort()).toEqual(['pip.glb', 'wishing-well.glb']);
    const text = listing();
    for (const line of [
      "'pip': require('../../assets/generated/models/pip.glb')",
      "'pip.mist': require('../../assets/generated/images/pip.mist.webp')",
      "'tap': require('../../assets/generated/sounds/tap-1.m4a')",
      "'tap-2': require('../../assets/generated/sounds/tap-2.m4a')",
      `'tap': {"gainDb":-6}`,
      `'pop': {"height":0.5,"bounds":{"min":[0,0,0],"max":[1,1,1]},"clips":{"idle":3}}`,
      `ASSET_KEY = '${key.publicKey}'`,
    ]) {
      expect(text).toContain(line);
    }
    expect(text).not.toContain('pop.glb');
  });

  it('takes the pictures of everything to wear along, when they have been made', () => {
    build();
    write('cosmetics/hat-sun.webp', 'hat');
    write('cosmetics/index.json', '{}');
    expect(bundleAssets({ assets, app })).toEqual({ models: 2, images: 4, sounds: 3 });
    expect(listing()).toContain("'hat-sun': require('../../assets/generated/images/hat-sun.webp')");
  });

  it('removes what is not needed any more and leaves the same files alone', () => {
    build();
    bundleAssets({ assets, app });
    const model = join(app, 'assets/generated/models/pip.glb');
    const before = statSync(model).mtimeMs;
    writeFileSync(join(app, 'assets/generated/models/old.glb'), 'old');
    bundleAssets({ assets, app });
    expect(statSync(model).mtimeMs).toBe(before);
    expect(existsSync(join(app, 'assets/generated/models/old.glb'))).toBe(false);
  });

  it('refuses files that were changed after they were signed, and a list that was signed by somebody else', () => {
    build();
    write('creatures/pip.glb', 'pop');
    expect(() => bundleAssets({ assets, app })).toThrow(/pip\.glb is not the file from the list/);
    build();
    write('index.json', JSON.stringify({ key: readKey(newKey()).publicKey, assets: [] }));
    expect(() => bundleAssets({ assets, app })).toThrow(/signature/);
    expect(existsSync(join(app, 'src/generated/assets.ts'))).toBe(false);
  });

  it('says what to do when nothing has been built', () => {
    expect(() => bundleAssets({ assets, app })).toThrow(/npm run assets/);
  });

  it('writes an empty list once, so that the app compiles from the first minute', () => {
    expect(writeEmptyList({ app })).toBe(true);
    const names = [...listing().matchAll(/^export const (\w+)/gm)].map((m) => m[1]);
    expect(names).toEqual(['MODELS', 'IMAGES', 'SOUNDS', 'MODEL_INFO', 'SOUND_INFO', 'ASSET_KEY']);
    expect(listing()).toContain("ASSET_KEY = ''");
    build();
    bundleAssets({ assets, app });
    const full = listing();
    expect(writeEmptyList({ app })).toBe(false);
    expect(listing()).toBe(full);
  });
});
