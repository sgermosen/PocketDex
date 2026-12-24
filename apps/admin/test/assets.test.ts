/** Would the app accept these packs? The console checks the same signature with the browser's own tools. */
import { createHash, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';
import { rawContent } from '@game/content';
import type { AssetPack, SignedManifest } from '@game/core';
import { describe, expect, it } from 'vitest';
import { checkSignature, incompleteCreatures, kindOfFile, packOf, sameList } from '../src/lib/asset-check.ts';
import { demoAssetKey } from './fake/asset-key.ts';
import { makeAssets } from './fake/assets.ts';

const { signed, manifest, publicKey } = makeAssets(Date.now());

describe('the signature', () => {
  it('fits to the key that is built into the app', async () => {
    expect(await checkSignature(signed, publicKey)).toBe('valid');
    expect(publicKey).toBe(demoAssetKey().publicKey);
  });

  it('of a real key made by node:crypto fits as well', async () => {
    const { privateKey } = generateKeyPairSync('ed25519');
    const raw = createPublicKey(privateKey).export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64');
    const payload = '{"version":"1"}';
    const own = { payload, signature: sign(null, Buffer.from(payload), privateKey).toString('base64'), keyId: 'k' };
    expect(await checkSignature(own, raw)).toBe('valid');
    expect(await checkSignature(own, publicKey)).toBe('invalid');
  });

  it('does not fit when one letter of the list was changed', async () => {
    const changed = signed.payload.replace('.glb', '.glB');
    expect(await checkSignature({ ...signed, payload: changed }, publicKey)).toBe('invalid');
  });

  it('that is missing or damaged is named as such', async () => {
    expect(await checkSignature({ ...signed, signature: '' }, publicKey)).toBe('unsigned');
    expect(await checkSignature({ ...signed, signature: 'not base64!' }, publicKey)).toBe('invalid');
    expect(await checkSignature(signed, undefined)).toBe('noKey');
    expect(await checkSignature(signed, 'c2hvcnQ=')).toBe('invalid');
  });
});

it('the list on the page is compared with the list that phones get', () => {
  const broken: SignedManifest = { ...signed, payload: '' };
  expect(sameList(signed, manifest)).toBe(true);
  expect(sameList(signed, { ...manifest, version: 'other' })).toBe(false);
  expect(sameList(signed, { ...manifest, createdAt: manifest.createdAt - 1 })).toBe(false);
  expect(sameList(broken, manifest)).toBe(false);
});

describe('files of creatures', () => {
  const pack = (id: string): AssetPack => manifest.packs.find((p) => p.id === id)!;
  const guest = rawContent.species.find((s) => s.eventId)!;

  it('are complete in every pack of the demo', () => {
    for (const p of manifest.packs) expect(incompleteCreatures(p, rawContent.species)).toEqual([]);
  });

  it('are missed by their name, whatever folder they are in', () => {
    const globe = rawContent.realms[0]!;
    const one = rawContent.species.find((s) => packOf(s) === globe.id)!;
    const { files, ...rest } = pack(globe.id);
    const without = files.filter((f) => !f.path.endsWith(`/${one.id}.mist.webp`) && !f.path.endsWith(`/${one.id}.glb`));
    const moved = without.map((f) => ({ ...f, path: `elsewhere/${f.path}` }));
    expect(incompleteCreatures({ ...rest, files: moved }, rawContent.species)).toEqual([
      { species: one, missing: ['model', 'silhouette'] },
    ]);
  });

  it('of a festival are expected in the pack of the festival', () => {
    expect(packOf(guest)).toBe(guest.eventId);
    const empty: AssetPack = { id: guest.eventId!, files: [], bytes: 0 };
    const missing = incompleteCreatures(empty, rawContent.species);
    expect(missing.map((m) => m.species.id)).toContain(guest.id);
    expect(missing.every((m) => m.species.eventId === guest.eventId && m.missing.length === 3)).toBe(true);
  });

  it('are sorted by what they are', () => {
    expect(['a/b.glb', 'b.WEBP', 'c.m4a', 'readme', 'x.y.png'].map(kindOfFile)).toEqual([
      'models',
      'pictures',
      'sounds',
      'other',
      'pictures',
    ]);
  });

  it('carry a hash that fits to the contract', () => {
    for (const file of pack('core').files)
      expect(file.sha256).toBe(createHash('sha256').update(file.path).digest('hex'));
  });
});
