/** Checks the signature of the asset list exactly like the app does, so that a bad upload is seen before families see it. */
import type { AssetManifest, AssetPack, SignedManifest, Species } from '@game/core';

export type SignatureState =
  | 'valid'
  /** The app refuses such packs. */
  | 'invalid'
  | 'unsigned'
  /** This console was built without the public key. */
  | 'noKey'
  /** The browser cannot check Ed25519 signatures. */
  | 'notSupported';

const fromBase64 = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

/** `publicKey`: the 32 raw bytes of the Ed25519 key, base64, the same text that is built into the app. */
export async function checkSignature(signed: SignedManifest, publicKey: string | undefined): Promise<SignatureState> {
  if (!signed.signature) return 'unsigned';
  if (!publicKey) return 'noKey';
  let key: CryptoKey;
  try {
    key = await crypto.subtle.importKey('raw', fromBase64(publicKey), { name: 'Ed25519' }, false, ['verify']);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotSupportedError') return 'notSupported';
    return 'invalid';
  }
  try {
    const good = await crypto.subtle.verify(
      { name: 'Ed25519' },
      key,
      fromBase64(signed.signature),
      new TextEncoder().encode(signed.payload),
    );
    return good ? 'valid' : 'invalid';
  } catch {
    return 'invalid';
  }
}

/** true when the phones get the same list as the one that this page shows. */
export function sameList(signed: SignedManifest, listed: AssetManifest): boolean {
  try {
    const { version, createdAt } = JSON.parse(signed.payload) as AssetManifest;
    return version === listed.version && createdAt === listed.createdAt;
  } catch {
    return false;
  }
}

export type AssetKind = 'models' | 'pictures' | 'sounds' | 'other';
const KINDS: Record<string, AssetKind> = {
  glb: 'models',
  webp: 'pictures',
  png: 'pictures',
  jpg: 'pictures',
  m4a: 'sounds',
  mp3: 'sounds',
  ogg: 'sounds',
  wav: 'sounds',
};
export const kindOfFile = (path: string): AssetKind => KINDS[path.split('.').at(-1)?.toLowerCase() ?? ''] ?? 'other';

/** What the app needs to show a creature. It looks files up by their name, whatever folder they are in. */
const NEEDED = { model: '.glb', picture: '.webp', silhouette: '.mist.webp' } as const;
export type CreatureFile = keyof typeof NEEDED;
export interface Incomplete {
  species: Species;
  missing: CreatureFile[];
}

/** Festival creatures travel with their festival, all others with their globe. */
export const packOf = (species: Pick<Species, 'realm' | 'eventId'>): string => species.eventId ?? species.realm;

export function incompleteCreatures(pack: AssetPack, species: readonly Species[]): Incomplete[] {
  const names = new Set(pack.files.map((f) => f.path.slice(f.path.lastIndexOf('/') + 1)));
  return species
    .filter((s) => packOf(s) === pack.id)
    .map((s) => ({
      species: s,
      missing: (Object.keys(NEEDED) as CreatureFile[]).filter((kind) => !names.has(`${s.id}${NEEDED[kind]}`)),
    }))
    .filter((s) => s.missing.length > 0);
}
