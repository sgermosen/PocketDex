/**
 * Puts the files that are part of the app from the first day into apps/mobile: the core pack of build/assets
 * (first globe, starters, avatar, shared props), the pictures of everything to wear, and all sounds. Also writes src/generated/assets.ts, because the
 * bundler of the app only finds files that are named in the code.
 *
 *   node tools/bundle-assets.mjs                after `npm run assets`
 *   node tools/bundle-assets.mjs --if-missing   writes an empty list if there is none, so that the app compiles
 */
import { createHash, createPublicKey, verify } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isStarted } from './started.mjs';

const REPOSITORY = fileURLToPath(new URL('../', import.meta.url));
const ASSETS = join(REPOSITORY, 'build/assets');
const APP = join(REPOSITORY, 'apps/mobile');

/** What stands in front of the 32 bytes of a public Ed25519 key in the usual container format. */
const CONTAINER = Buffer.from('302a300506032b6570032100', 'hex');

const readJson = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined);
const sorted = (map) => [...map].sort(([a], [b]) => (a < b ? -1 : 1));

/** Lists everything that belongs into the app: [folder in the app, name in the code, file]. */
function collect(assets) {
  const index = readJson(join(assets, 'index.json'));
  const signed = readJson(join(assets, 'manifest.json'));
  if (!index || !signed) throw new Error(`There is nothing in ${assets}: run "npm run assets" first`);
  const key = createPublicKey({
    key: Buffer.concat([CONTAINER, Buffer.from(index.key, 'base64')]),
    format: 'der',
    type: 'spki',
  });
  if (!verify(null, Buffer.from(signed.payload), key, Buffer.from(signed.signature, 'base64'))) {
    throw new Error('manifest.json does not carry the signature of the key in index.json: build the assets again');
  }
  const core = JSON.parse(signed.payload).packs.find((pack) => pack.id === 'core');
  const models = new Map();
  const images = new Map();
  for (const { path, sha256 } of core?.files ?? []) {
    const from = join(assets, path);
    if (createHash('sha256').update(readFileSync(from)).digest('hex') !== sha256) {
      throw new Error(`${path} is not the file from the list: build the assets again`);
    }
    const name = basename(path);
    if (name.endsWith('.glb')) models.set(name.slice(0, -4), from);
    else images.set(name.replace(/\.\w+$/, ''), from);
  }

  // made on this computer from the code of the app: they are never downloaded, so they are not in the signed list
  const clothes = join(assets, 'cosmetics');
  for (const name of existsSync(clothes) ? readdirSync(clothes) : []) {
    if (name.endsWith('.webp')) images.set(name.slice(0, -5), join(clothes, name));
  }

  const sounds = new Map();
  const loudness = new Map();
  for (const { id, variations, gainDb } of readJson(join(assets, 'audio/index.json')) ?? []) {
    variations.forEach((file, i) => {
      sounds.set(i ? `${id}-${i + 1}` : id, join(assets, 'audio', file));
    });
    if (gainDb) loudness.set(id, { gainDb });
  }
  // also of models that are downloaded later
  const info = new Map(index.assets.map(({ id, height, bounds, clips }) => [id, { height, bounds, clips }]));
  return { key: index.key, models, images, sounds, info, loudness };
}

/** Copies what has changed and removes what is not needed any more. */
function copyInto(folder, files) {
  mkdirSync(folder, { recursive: true });
  const wanted = new Set([...files.values()].map((file) => basename(file)));
  for (const old of readdirSync(folder)) if (!wanted.has(old)) rmSync(join(folder, old), { recursive: true });
  for (const file of files.values()) {
    const to = join(folder, basename(file));
    if (!existsSync(to) || statSync(to).size !== statSync(file).size || !readFileSync(to).equals(readFileSync(file))) {
      copyFileSync(file, to);
    }
  }
}

const requires = (folder, files) =>
  sorted(files)
    .map(([name, file]) => `  '${name}': require('../../assets/generated/${folder}/${basename(file)}'),\n`)
    .join('');
const facts = (map) =>
  sorted(map)
    .map(([name, value]) => `  '${name}': ${JSON.stringify(value)},\n`)
    .join('');
const block = (lines) => (lines ? `{\n${lines}}` : '{}');

function source({ key = '', models, images, sounds, info, loudness }) {
  const empty = models.size === 0;
  return `/* biome-ignore-all lint: written by tools/bundle-assets.mjs, never by hand${empty ? '. Empty until `npm run assets` has run once' : ''} */
interface ModelFacts {
  /** Metres in the world of the game. */
  height: number;
  bounds?: { min: number[]; max: number[] };
  /** Seconds. */
  clips: Record<string, number>;
}

export const MODELS: Record<string, number> = ${block(requires('models', models))};

export const IMAGES: Record<string, number> = ${block(requires('images', images))};

export const SOUNDS: Record<string, number> = ${block(requires('sounds', sounds))};

export const MODEL_INFO: Record<string, ModelFacts> = ${block(facts(info))};

export const SOUND_INFO: Record<string, { gainDb?: number }> = ${block(facts(loudness))};

/** Base64 Ed25519 public key that signs the asset packs. */
export const ASSET_KEY = '${key}';
`;
}

/** Returns the number of files in the app. */
export function bundleAssets({ assets = ASSETS, app = APP } = {}) {
  const content = collect(assets);
  for (const folder of ['models', 'images', 'sounds']) {
    copyInto(join(app, 'assets/generated', folder), content[folder]);
  }
  const file = join(app, 'src/generated/assets.ts');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, source(content));
  return { models: content.models.size, images: content.images.size, sounds: content.sounds.size };
}

/** A valid list without files, so that the app compiles before the assets have been built. */
export function writeEmptyList({ app = APP } = {}) {
  const file = join(app, 'src/generated/assets.ts');
  if (existsSync(file)) return false;
  const none = new Map();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, source({ models: none, images: none, sounds: none, info: none, loudness: none }));
  return true;
}

if (isStarted(import.meta.url)) {
  try {
    if (process.argv.includes('--if-missing')) {
      console.log(writeEmptyList() ? 'Wrote an empty list of assets.' : 'The list of assets is already there.');
    } else {
      const { models, images, sounds } = bundleAssets();
      console.log(`In the app: ${models} models, ${images} pictures, ${sounds} sounds.`);
    }
  } catch (error) {
    console.error(`ERROR   ${error.message}`);
    process.exitCode = 1;
  }
}
