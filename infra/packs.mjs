/**
 * Does a server have the models that phones wait for? The app brings only the first globe along. All others and the festivals are
 * packs of our server, and a phone takes them only when their list carries our signature. Needs only Node, no installation.
 */
import { createHash, createPublicKey, verify } from 'node:crypto';

/** What stands in front of the 32 bytes of a public Ed25519 key in the usual container format. */
const CONTAINER = Buffer.from('302a300506032b6570032100', 'hex');
/** This pack is part of the app: a server that has nothing else gives families nothing. */
const IN_THE_APP = 'core';
/**
 * What phones take (apps/mobile/src/services/assets/manifest.ts). One file that is different, and they refuse the whole list. Apps that
 * families have already keep the rule of their day: a new kind of file has to wait until nobody uses them any more.
 */
const PACK = /^[a-z0-9-]{1,64}$/;
const PATH = /^(?:[a-z0-9][a-z0-9_-]*\/)*[a-z0-9][a-z0-9_.-]*\.(?:glb|webp|png|json|m4a|mp3|ogg|wav)$/i;
const LARGEST_FILE = 64 * 1024 * 1024;
/** Node reads over a letter that does not belong there, a phone refuses the signature because of it. */
const BASE64 = /^[\w+/=\s-]*$/;

/** What is wrong with the list of packs of a server. Empty = fine. `key`: ASSET_PUBLIC_KEY, 32 bytes in base64. */
export function packProblems(signed, key) {
  const trusted = Buffer.from(String(key ?? ''), 'base64');
  if (trusted.length !== 32) return ['ASSET_PUBLIC_KEY is missing or not a key: 32 bytes in base64'];
  const packs = packsOf(signed);
  if (!packs) return ['the list of models cannot be read'];
  const strange = strangeName(packs);
  if (strange !== undefined)
    return [`phones refuse the whole list of models because of ${JSON.stringify(strange)}: its name, kind or size`];
  if (packs.every(({ id, files }) => id === IN_THE_APP || !files.length))
    return ['the server has no models: families only see the first globe'];
  if (!signed.signature) return ['the list of models is not signed: no phone takes it'];
  if (isGenuine(signed, trusted)) return [];
  const [theirs, ours] = [signed.keyId, nameOf(trusted)];
  return theirs === ours
    ? ['the list of models was changed after it had been signed: no phone takes it']
    : [`the list of models is signed with the key ${JSON.stringify(theirs)}, but the apps only trust "${ours}"`];
}

/** A pattern alone also likes a list with one hash in it. */
const isHash = (value) => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

/** Nothing when a phone could not read the list either (apps/mobile/src/services/assets/manifest.ts). */
function packsOf(signed) {
  try {
    const { version, createdAt, packs } = JSON.parse(signed.payload);
    const isFile = ({ path, sha256, bytes }) =>
      typeof path === 'string' && isHash(sha256) && Number.isInteger(bytes) && bytes >= 0;
    const complete = typeof version === 'string' && typeof createdAt === 'number';
    return complete && packs.every(({ id, files }) => typeof id === 'string' && files.every(isFile))
      ? packs
      : undefined;
  } catch {
    return undefined;
  }
}

/** The first pack or file with a name, a kind or a size that no phone takes. */
function strangeName(packs) {
  for (const { id, files } of packs) {
    if (!PACK.test(id)) return id;
    const file = files.find(({ path, bytes }) => !PATH.test(path) || path.includes('..') || bytes > LARGEST_FILE);
    if (file) return file.path;
  }
  return undefined;
}

function isGenuine({ payload, signature }, trusted) {
  try {
    const key = createPublicKey({ key: Buffer.concat([CONTAINER, trusted]), format: 'der', type: 'spki' });
    return BASE64.test(signature) && verify(null, Buffer.from(payload), key, Buffer.from(signature, 'base64'));
  } catch {
    return false;
  }
}

/** The short name of a key in `keyId`, made like in packages/creature-factory/src/node/signing.ts. */
const nameOf = (key) => `assets-${createHash('sha256').update(key).digest('hex').slice(0, 8)}`;
