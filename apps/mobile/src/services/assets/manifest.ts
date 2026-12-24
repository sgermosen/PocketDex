/** Reads the list of asset packs and refuses it unless it carries our own signature. */
import type { AssetFile, AssetManifest, AssetPack, SignedManifest } from '@game/core';
import { hashes, verify } from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';
import { fromBase64 } from '../shared/base64.ts';

hashes.sha512 = sha512;

const SHA256 = /^[0-9a-f]{64}$/;
/** 'models/fortling.glb': folders and simple names only, so that a file can never be written somewhere else. */
const PATH = /^(?:[a-z0-9][a-z0-9_-]*\/)*[a-z0-9][a-z0-9_.-]*\.(?:glb|webp|png|json|m4a|mp3|ogg|wav)$/i;
const MAX_FILE = 64 * 1024 * 1024;

const isFile = (value: unknown): value is AssetFile => {
  const f = value as Partial<AssetFile> | null;
  return (
    typeof f?.path === 'string' &&
    PATH.test(f.path) &&
    !f.path.includes('..') &&
    typeof f.sha256 === 'string' &&
    SHA256.test(f.sha256) &&
    Number.isInteger(f.bytes) &&
    f.bytes! >= 0 &&
    f.bytes! <= MAX_FILE
  );
};
const isPack = (value: unknown): value is AssetPack => {
  const p = value as Partial<AssetPack> | null;
  return typeof p?.id === 'string' && /^[a-z0-9-]{1,64}$/.test(p.id) && Array.isArray(p.files) && p.files.every(isFile);
};

export class AssetError extends Error {
  readonly code: 'signature' | 'manifest' | 'hash' | 'space' | 'unknownPack' | 'network' | 'session';
  constructor(code: AssetError['code'], message: string) {
    super(message);
    this.name = 'AssetError';
    this.code = code;
  }
}

/** `key` is the public key that was built into the app (base64, 32 bytes). */
export function openManifest(signed: SignedManifest, key: string): AssetManifest {
  let genuine = false;
  try {
    genuine = verify(fromBase64(signed.signature), utf8ToBytes(signed.payload), fromBase64(key), { zip215: false });
  } catch {
    // a damaged signature or key counts as a wrong one
  }
  if (!genuine) throw new AssetError('signature', 'The list of asset packs is not signed by us');
  let manifest: Partial<AssetManifest>;
  try {
    manifest = JSON.parse(signed.payload) as Partial<AssetManifest>;
  } catch {
    throw new AssetError('manifest', 'The list of asset packs cannot be read');
  }
  if (typeof manifest.version !== 'string' || typeof manifest.createdAt !== 'number')
    throw new AssetError('manifest', 'The list of asset packs has no version');
  if (!Array.isArray(manifest.packs) || !manifest.packs.every(isPack))
    throw new AssetError('manifest', 'The list of asset packs contains a broken entry');
  return manifest as AssetManifest;
}
