import { createPrivateKey, createPublicKey, generateKeyPairSync, type KeyObject, sign, verify } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { SignedManifest } from '@game/core';
import { DATA } from './paths.ts';
import { sha256 } from './hash.ts';

/**
 * The app accepts packs only when their list carries our signature. The key for real releases comes from
 * ASSET_SIGNING_KEY; on a developer's computer a key is made once and stays in .data, which git ignores.
 */
const LOCAL_KEY = `${DATA}asset-signing-key.txt`;
/** What stands in front of the 32 secret bytes in the usual container format. */
const CONTAINER = Buffer.from('302e020100300506032b657004220420', 'hex');

export interface AssetKey {
  key: KeyObject;
  /** 32 bytes in base64, as the app has them built in. */
  publicKey: string;
  /** Short name of the public key, tells a wrong key from a broken file. */
  id: string;
}

/** Reads 32 secret bytes in base64, or a PEM text. */
export function readKey(text: string): AssetKey {
  let key: KeyObject;
  if (text.includes('PRIVATE KEY')) key = createPrivateKey(text.replaceAll('\\n', '\n'));
  else {
    const seed = Buffer.from(text.trim(), 'base64');
    if (seed.length !== 32) throw new Error('ASSET_SIGNING_KEY must be 32 bytes in base64 or an Ed25519 key as PEM');
    key = createPrivateKey({ key: Buffer.concat([CONTAINER, seed]), format: 'der', type: 'pkcs8' });
  }
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('ASSET_SIGNING_KEY is not an Ed25519 key');
  const bytes = createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32);
  return { key, publicKey: bytes.toString('base64'), id: `assets-${sha256(bytes).slice(0, 8)}` };
}

/** 32 new secret bytes in base64. */
export function newKey(): string {
  const { privateKey } = generateKeyPairSync('ed25519');
  return privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32).toString('base64');
}

export function assetKey(environment: NodeJS.ProcessEnv = process.env): AssetKey {
  if (environment.ASSET_SIGNING_KEY) return readKey(environment.ASSET_SIGNING_KEY);
  if (!existsSync(LOCAL_KEY)) {
    mkdirSync(DATA, { recursive: true });
    writeFileSync(LOCAL_KEY, `${newKey()}\n`, { mode: 0o600 });
  }
  return readKey(readFileSync(LOCAL_KEY, 'utf8'));
}

export function signed(payload: string, { key, id }: AssetKey): SignedManifest {
  return { payload, signature: sign(null, Buffer.from(payload), key).toString('base64'), keyId: id };
}

export const isGenuine = ({ payload, signature }: SignedManifest, { key }: AssetKey): boolean =>
  verify(null, Buffer.from(payload), createPublicKey(key), Buffer.from(signature, 'base64'));
