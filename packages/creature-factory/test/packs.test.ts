import { generateKeyPairSync, verify } from 'node:crypto';
import type { AssetManifest } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { AssetEntry } from '../src/node/output.ts';
import { makePacks, packOf } from '../src/node/packs.ts';
import { assetKey, isGenuine, newKey, readKey, signed } from '../src/node/signing.ts';
import { loadWorld, propHeight, type World, worldHeight } from '../src/node/species.ts';

const species = (id: string, realm: string, more = {}) =>
  [
    id,
    {
      id,
      realm,
      name: id,
      mood: 'shy',
      trick: 'spin',
      rarity: 'common',
      stage: 1,
      tint: ['#fff', '#fff'],
      line: id,
      ...more,
    },
  ] as const;
const realm = (id: string, order: number, ...props: string[]) =>
  [id, { id, order, props: props.map((p) => ({ id: p, size: [1, 3], where: 'green' })) }] as const;
const world = {
  species: new Map([species('pip', 'home'), species('pop', 'sea'), species('elf', 'home', { eventId: 'winter' })]),
  realms: new Map([realm('home', 0, 'lamp', 'tree'), realm('sea', 1, 'boat', 'tree')]),
  first: 'home',
} as unknown as World;

const entry = (id: string, kind: AssetEntry['kind']): AssetEntry => {
  const file = (name: string) => ({ file: `${kind}/${name}`, sha256: 'ab'.repeat(32), bytes: 100 });
  return {
    ...{ id, kind, ...file(`${id}.glb`), height: 1, triangles: 1, joints: 1, key: 'k', clips: {}, attach: {} },
    ...{ bounds: { min: [0, 0, 0], max: [1, 1, 1] }, picture: file(`${id}.webp`) },
    ...(kind === 'creatures' ? { mist: file(`${id}.mist.webp`) } : {}),
  };
};

describe('packs', () => {
  it('put everything of the first globe and shared things into the app, the rest where it is needed', () => {
    const where = (id: string, kind: AssetEntry['kind']) => packOf({ id, kind }, world);
    expect(where('pip', 'creatures')).toBe('core');
    expect(where('pop', 'creatures')).toBe('sea');
    expect(where('elf', 'creatures')).toBe('winter');
    expect(where('lamp', 'props')).toBe('core');
    expect(where('boat', 'props')).toBe('sea');
    expect(where('tree', 'props')).toBe('core');
    expect(where('wishing-well', 'props')).toBe('core');
    expect(where('well-home', 'props')).toBe('core');
    expect(where('well-sea', 'props')).toBe('sea');
    expect(where('top-hat', 'avatar')).toBe('core');
  });

  it('list every file with its size and hash, the core pack first', () => {
    const packs = makePacks([entry('elf', 'creatures'), entry('pip', 'creatures'), entry('boat', 'props')], world);
    expect(packs.map((p) => [p.id, p.bytes])).toEqual([
      ['core', 300],
      ['sea', 200],
      ['winter', 300],
    ]);
    expect(packs[0].files.map((f) => f.path)).toEqual([
      'creatures/pip.glb',
      'creatures/pip.webp',
      'creatures/pip.mist.webp',
    ]);
    expect(makePacks([], world)).toEqual([{ id: 'core', bytes: 0, files: [] }]);
  });
});

describe('the signature of the packs', () => {
  const manifest: AssetManifest = { version: 'x', createdAt: 1, packs: makePacks([entry('pip', 'creatures')], world) };

  it('can be checked with the 32 public bytes and notices every change', () => {
    const key = readKey(newKey());
    const list = signed(JSON.stringify(manifest), key);
    expect(isGenuine(list, key)).toBe(true);
    expect(isGenuine({ ...list, payload: list.payload.replace('100', '101') }, key)).toBe(false);
    expect(isGenuine(list, readKey(newKey()))).toBe(false);
    expect(Buffer.from(key.publicKey, 'base64')).toHaveLength(32);
    const jwk = { kty: 'OKP', crv: 'Ed25519', x: Buffer.from(key.publicKey, 'base64').toString('base64url') };
    const lines = Buffer.from(list.payload);
    expect(verify(null, lines, { key: jwk, format: 'jwk' }, Buffer.from(list.signature, 'base64'))).toBe(true);
    expect(list.keyId).toMatch(/^assets-[0-9a-f]{8}$/);
  });

  it('reads a key as 32 bytes in base64 or as PEM, also in one line', () => {
    const seed = newKey();
    const { key, publicKey } = readKey(seed);
    const pem = key.export({ format: 'pem', type: 'pkcs8' }).toString();
    expect(readKey(pem).publicKey).toBe(publicKey);
    expect(readKey(pem.replaceAll('\n', '\\n')).publicKey).toBe(publicKey);
    expect(assetKey({ ASSET_SIGNING_KEY: seed }).publicKey).toBe(publicKey);
  });

  it('refuses other keys', () => {
    expect(() => readKey('c2hvcnQ=')).toThrow(/32 bytes/);
    const other = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
    expect(() => readKey(other.export({ format: 'pem', type: 'pkcs8' }).toString())).toThrow(/not an Ed25519 key/);
  });
});

describe('what the factory knows about the game', () => {
  it('finds all species with mood and trick, and the first globe', async () => {
    const real = await loadWorld();
    expect(real.first).toBe('cozy-hollow');
    expect(real.species.get('fortling')).toMatchObject({ realm: 'cozy-hollow', trick: expect.any(String) });
    expect(real.species.size).toBeGreaterThan(300);
  });

  it('gives rare and grown-up creatures more height, and things the middle of their sizes', () => {
    expect(worldHeight({ rarity: 'common', stage: 1 })).toBeLessThan(worldHeight({ rarity: 'common', stage: 3 }));
    expect(worldHeight({ rarity: 'legendary', stage: 1 })).toBeGreaterThan(worldHeight({ rarity: 'rare', stage: 1 }));
    expect(worldHeight({ rarity: 'legendary', stage: 3 })).toBeLessThanOrEqual(1.2);
    expect(worldHeight(undefined)).toBeGreaterThanOrEqual(0.35);
    expect(propHeight('boat', world)).toBe(2);
    expect(propHeight('unknown', world)).toBe(1);
  });
});
