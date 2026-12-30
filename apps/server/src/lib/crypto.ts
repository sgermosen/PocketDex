/** Small, boring helpers around node:crypto. Nothing here is invented: AES-256-GCM, HMAC-SHA256, SHA-256. */
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export interface NamedKey {
  id: string;
  key: Buffer;
}

/** Keys by id. The newest one is used for new data, the others still open old data. */
export interface KeyRing {
  newest: NamedKey;
  all: readonly NamedKey[];
}

const KEY_BYTES = 32;

/** Text form: "id:base64,id:base64", newest first. */
export function parseKeyRing(text: string): KeyRing {
  const all = text
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part): NamedKey => {
      const [id = '', value = ''] = part.split(':', 2);
      if (!/^[a-zA-Z0-9_-]{1,20}$/.test(id))
        throw new Error('every key is written as "id:base64", the id with letters and digits');
      const key = Buffer.from(value, 'base64');
      if (key.length !== KEY_BYTES) throw new Error(`key "${id}" must have ${KEY_BYTES} bytes`);
      return { id, key };
    });
  const newest = all[0];
  if (!newest) throw new Error('there is no key');
  if (new Set(all.map((k) => k.id)).size !== all.length) throw new Error('two keys have the same id');
  return { newest, all };
}

/** Zeros, repeated patterns and readable text are not random. */
export function isWeakKey(base64: string): boolean {
  const key = Buffer.from(base64, 'base64');
  const readable = key.every((b) => b >= 0x20 && b < 0x7f);
  return key.length < KEY_BYTES || new Set(key).size < 16 || readable;
}

export const sha256 = (data: string | Buffer): Buffer => createHash('sha256').update(data).digest();
export const sha256Hex = (data: string | Buffer): string => createHash('sha256').update(data).digest('hex');
export const hmac = (key: string | Buffer, data: string | Buffer): Buffer =>
  createHmac('sha256', key).update(data).digest();

/** 256 random bits as text without special characters. */
export const randomToken = (bytes = 32): string => randomBytes(bytes).toString('base64url');

/** Compares secrets without telling how many characters were right. */
export function safeEqual(a: string | Buffer, b: string | Buffer): boolean {
  const x = typeof a === 'string' ? Buffer.from(a) : a;
  const y = typeof b === 'string' ? Buffer.from(b) : b;
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Long random tokens need no salt: only this hash is stored. */
export const tokenHash = (token: string): string => createHash('sha256').update(token).digest('base64url');

/**
 * Encrypts short texts for the database. The context (for example "email:<player id>") is authenticated, so a
 * sealed value cannot be moved to another row or column.
 */
export class Vault {
  private readonly ring: KeyRing;

  constructor(ring: KeyRing) {
    this.ring = ring;
  }

  /** "keyId.iv.tag.ciphertext" */
  seal(plain: string, context: string): string {
    const { id, key } = this.ring.newest;
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv).setAAD(Buffer.from(context));
    const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    return [id, iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), data.toString('base64url')].join(
      '.',
    );
  }

  open(sealed: string, context: string): string {
    const [id, iv = '', tag = '', data = ''] = sealed.split('.');
    const key = this.ring.all.find((k) => k.id === id)?.key;
    if (!key)
      throw new Error(
        `No data key with id "${id}". Keep old keys in DATA_KEYS until every row is sealed with the new one`,
      );
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'), { authTagLength: 16 })
      .setAAD(Buffer.from(context))
      .setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
  }

  /** Id of the key that seals new data. Rows that start differently wait for re-encryption. */
  get newestId(): string {
    return this.ring.newest.id;
  }
}

/** Keyed hash for finding a row by a guessable value (email address, short code) without storing the value. */
export class Lookup {
  private readonly key: Buffer;

  constructor(key: Buffer) {
    this.key = key;
  }

  hash(kind: 'email' | 'pair' | 'friend' | 'age' | 'staff' | 'recovery' | 'consent', value: string): string {
    return hmac(this.key, `${kind}\n${value}`).toString('base64url');
  }
}
