/** Asset packs as the asset builder makes them, see docs/ARCHITECTURE.md. */
import { createHash, sign } from 'node:crypto';
import { rawContent } from '@game/content';
import type { AssetFile, AssetManifest, AssetPack, SignedManifest } from '@game/core';
import { DAY, hash32 } from '@game/core';
import { demoAssetKey } from './asset-key.ts';

const file = (path: string, bytes: number): AssetFile => ({
  path,
  bytes,
  sha256: createHash('sha256').update(path).digest('hex'),
});
const pack = (id: string, files: AssetFile[]): AssetPack => ({
  id,
  files,
  bytes: files.reduce((n, f) => n + f.bytes, 0),
});
const size = (seed: string, from: number, to: number): number => from + (hash32(seed) % (to - from));

function creaturePack(id: string, species: ReadonlyArray<{ id: string }>): AssetPack {
  const files = species.flatMap((s) => [
    file(`models/${s.id}.glb`, size(s.id, 58_000, 190_000)),
    file(`stickers/${s.id}.webp`, size(`${s.id}.webp`, 14_000, 33_000)),
    file(`stickers/${s.id}.mist.webp`, size(`${s.id}.mist`, 4_000, 9_000)),
  ]);
  return pack(id, [...files, file(`music/${id}.m4a`, size(id, 900_000, 2_100_000))]);
}

export interface FakeAssets {
  manifest: AssetManifest;
  signed: SignedManifest;
  /** Raw Ed25519 key, base64. */
  publicKey: string;
}

export function makeAssets(now: number): FakeAssets {
  const core = pack('core', [
    ...rawContent.cosmetics.flatMap((c) =>
      c.style.model ? [file(`wearables/${c.style.model}.glb`, size(c.id, 21_000, 84_000))] : [],
    ),
    file('sounds/taps.m4a', 412_000),
    file('sounds/creatures.m4a', 1_264_000),
    file('textures/toon-ramp.png', 4_100),
  ]);
  const packs = [
    core,
    ...rawContent.realms.map((r) =>
      creaturePack(
        r.id,
        rawContent.species.filter((s) => s.realm === r.id),
      ),
    ),
    ...rawContent.events.map((e) =>
      creaturePack(
        e.id,
        rawContent.species.filter((s) => s.eventId === e.id),
      ),
    ),
  ];
  const manifest: AssetManifest = { version: '2026.12.3', createdAt: now - 6 * DAY, packs };
  const payload = JSON.stringify(manifest);
  const { publicKey, privateKey } = demoAssetKey();
  return {
    manifest,
    signed: {
      payload,
      signature: sign(null, Buffer.from(payload), privateKey).toString('base64'),
      keyId: 'assets-2026',
    },
    publicKey,
  };
}
