import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import type { AssetFile, AssetManifest, SignedManifest } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { openManifest } from '../src/services/assets/manifest.ts';
import type { PackFiles, Packs } from '../src/services/assets/packs.ts';
import { createPacks, describePath } from '../src/services/assets/packs.ts';
import { MemoryLocal } from './support/memory.ts';

// keys and signatures come from OpenSSL, as in the build; the app checks them with its own library
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const KEY = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64');
const seal = (payload: string, key = privateKey): SignedManifest => ({
  payload,
  signature: sign(null, Buffer.from(payload), key).toString('base64'),
  keyId: 'test',
});
const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');
const file = (path: string, text: string): AssetFile => ({
  path,
  sha256: sha256(text),
  bytes: Buffer.byteLength(text),
});

const CONTENT: Record<string, string> = {
  'models/pebblo.glb': 'the model of Pebblo',
  'images/pebblo.webp': 'the picture of Pebblo',
  'images/pebblo.mist.webp': 'the grey picture of Pebblo',
  'sounds/pebblo-hello.m4a': 'the voice of Pebblo',
};
const manifest = (content = CONTENT, version = '1'): AssetManifest => {
  const files = Object.entries(content).map(([path, text]) => file(path, text));
  return {
    version,
    createdAt: 1_000,
    packs: [{ id: 'puddle-harbor', bytes: files.reduce((n, f) => n + f.bytes, 0), files }],
  };
};

describe('the signed list', () => {
  const text = JSON.stringify(manifest());

  it('opens with our key', () => {
    expect(openManifest(seal(text), KEY)).toEqual(manifest());
  });
  it('is refused with a wrong signature', () => {
    const other = generateKeyPairSync('ed25519');
    expect(() => openManifest(seal(text, other.privateKey), KEY)).toThrowError(
      expect.objectContaining({ code: 'signature' }),
    );
  });
  it('is refused when a single letter was changed', () => {
    const signed = seal(text);
    expect(() => openManifest({ ...signed, payload: text.replace('puddle', 'muddle') }, KEY)).toThrowError(
      expect.objectContaining({ code: 'signature' }),
    );
  });
  it('is refused with a broken or empty signature, or without a key', () => {
    for (const signature of ['', 'AAAA', 'not base64!'])
      expect(() => openManifest({ payload: text, signature, keyId: 'x' }, KEY)).toThrowError(
        expect.objectContaining({ code: 'signature' }),
      );
    expect(() => openManifest(seal(text), '')).toThrowError(expect.objectContaining({ code: 'signature' }));
  });
  it('never lets a file leave its folder, even when it is signed', () => {
    for (const path of ['../../game.db', '/etc/passwd', 'models/../../x.glb', 'models/x.exe', 'file:///x.glb', ''])
      expect(() => openManifest(seal(JSON.stringify(manifest({ [path]: 'x' }))), KEY)).toThrowError(
        expect.objectContaining({ code: 'manifest' }),
      );
  });
  it('is refused when it is signed but not a list', () => {
    for (const payload of [
      'no json',
      '{}',
      '{"version":"1","createdAt":1}',
      '{"version":"1","createdAt":1,"packs":[{"id":"a"}]}',
    ])
      expect(() => openManifest(seal(payload), KEY)).toThrowError(expect.objectContaining({ code: 'manifest' }));
  });
});

/** Files in memory. The web is a table of what each address delivers. */
class Disk implements PackFiles {
  readonly web = new Map<string, string>();
  readonly ready = new Map<string, string>();
  readonly parts = new Map<string, string>();
  readonly loads: string[] = [];
  free = 1e12;
  has = (name: string, bytes: number): boolean =>
    Buffer.byteLength(this.ready.get(name) ?? '') === bytes && this.ready.has(name);
  async load({ url }: { url: string }, name: string): Promise<void> {
    this.loads.push(url);
    const text = this.web.get(url);
    if (text === undefined) throw new Error('404');
    this.parts.set(name, text);
  }
  hash = async (name: string): Promise<string> => sha256(this.parts.get(name) ?? '');
  async keep(name: string): Promise<void> {
    this.ready.set(name, this.parts.get(name)!);
    this.parts.delete(name);
  }
  discard = (name: string): void => void this.parts.delete(name);
  remove = (name: string): void => void this.ready.delete(name);
  list = (): string[] => [...this.ready.keys()];
  uri = (name: string): string => `file:///packs/${name}`;
  space = (): number => this.free;
}

describe('asset packs', () => {
  let disk: Disk;
  let local: MemoryLocal;
  let list: AssetManifest | null;
  let packs: Packs;
  const publish = (content: Record<string, string>, version = '1'): void => {
    list = manifest(content, version);
    for (const text of Object.values(content)) disk.web.set(sha256(text), text);
  };
  const open = async (): Promise<Packs> => {
    packs = createPacks({
      files: disk,
      local,
      download: (f) => ({ url: f.sha256 }),
      async manifest() {
        if (!list) throw new Error('offline');
        return list;
      },
    });
    await packs.open();
    return packs;
  };

  beforeEach(async () => {
    disk = new Disk();
    local = new MemoryLocal();
    publish(CONTENT);
    await open();
  });

  it('names what a file is', () => {
    expect(describePath('models/pebblo.glb')).toEqual({ kind: 'model', id: 'pebblo', ending: 'glb' });
    expect(describePath('images/pebblo.mist.webp')).toEqual({ kind: 'image', id: 'pebblo.mist', ending: 'webp' });
    expect(describePath('sounds/pebblo-hello.m4a')).toMatchObject({ kind: 'sound', id: 'pebblo-hello' });
  });

  it('are loaded, checked and found', async () => {
    const progress: number[] = [];
    packs.onChange(() => progress.push(packs.state('puddle-harbor').progress));
    expect(packs.state('puddle-harbor')).toEqual({ state: 'missing', progress: 0 });
    await packs.ensure('puddle-harbor');
    expect(packs.state('puddle-harbor')).toEqual({ state: 'ready', progress: 1 });
    expect(packs.find('model', 'pebblo')).toBe(`file:///packs/${sha256('the model of Pebblo')}.glb`);
    expect(packs.find('image', 'pebblo.mist')).toContain(sha256('the grey picture of Pebblo'));
    expect(packs.find('sound', 'pebblo-hello')).not.toBeNull();
    expect(packs.find('model', 'somebody-else')).toBeNull();
    expect([...progress].sort((a, b) => a - b)).toEqual(progress);
    // also after a restart without network
    list = null;
    await open();
    expect(packs.state('puddle-harbor').state).toBe('ready');
    await packs.ensure('puddle-harbor');
    expect(packs.find('model', 'pebblo')).not.toBeNull();
  });

  it('are refused as a whole when one file has a wrong hash', async () => {
    disk.web.set(sha256('the model of Pebblo'), 'a completely different model');
    await expect(packs.ensure('puddle-harbor')).rejects.toMatchObject({ code: 'hash' });
    expect(packs.state('puddle-harbor').state).toBe('missing');
    expect(packs.find('model', 'pebblo')).toBeNull();
    expect(packs.find('image', 'pebblo')).toBeNull();
    // the wrong bytes are gone and never get a real name
    expect([...disk.parts.values(), ...disk.ready.values()]).not.toContain('a completely different model');
  });

  it('go on where they stopped', async () => {
    const model = sha256('the model of Pebblo');
    disk.web.delete(model);
    await expect(packs.ensure('puddle-harbor')).rejects.toMatchObject({ code: 'network' });
    const before = disk.loads.length;
    const kept = disk.ready.size;
    expect(kept).toBeGreaterThan(0);
    disk.web.set(model, 'the model of Pebblo');
    await packs.ensure('puddle-harbor');
    expect(disk.loads.length - before).toBe(4 - kept);
    expect(packs.state('puddle-harbor').state).toBe('ready');
  });

  it('keep the old version until the new one is complete, and load only what has changed', async () => {
    await packs.ensure('puddle-harbor');
    const old = packs.find('model', 'pebblo');
    publish({ ...CONTENT, 'models/pebblo.glb': 'a prettier Pebblo' }, '2');
    disk.web.delete(sha256('a prettier Pebblo'));
    await expect(packs.ensure('puddle-harbor')).rejects.toMatchObject({ code: 'network' });
    expect(packs.find('model', 'pebblo')).toBe(old);
    expect(packs.state('puddle-harbor').state).toBe('ready');
    disk.web.set(sha256('a prettier Pebblo'), 'a prettier Pebblo');
    disk.loads.length = 0;
    await packs.ensure('puddle-harbor');
    expect(disk.loads).toEqual([sha256('a prettier Pebblo')]);
    expect(packs.find('model', 'pebblo')).toContain(sha256('a prettier Pebblo'));
    // nobody needs the old file any more
    expect(disk.list()).not.toContain(`${sha256('the model of Pebblo')}.glb`);
  });

  it('need enough room', async () => {
    disk.free = 1_000;
    await expect(packs.ensure('puddle-harbor')).rejects.toMatchObject({ code: 'space' });
    expect(disk.loads).toEqual([]);
  });

  it('are loaded once when two screens ask for them', async () => {
    await Promise.all([packs.ensure('puddle-harbor'), packs.ensure('puddle-harbor')]);
    expect(disk.loads).toHaveLength(4);
  });

  it('come again when the system has emptied its cache', async () => {
    await packs.ensure('puddle-harbor');
    disk.ready.delete(`${sha256('the model of Pebblo')}.glb`);
    await open();
    expect(packs.state('puddle-harbor').state).toBe('missing');
    await packs.ensure('puddle-harbor');
    expect(packs.state('puddle-harbor').state).toBe('ready');
  });

  it('say when there is no such pack', async () => {
    await expect(packs.ensure('atlantis')).rejects.toMatchObject({ code: 'unknownPack' });
  });
});
