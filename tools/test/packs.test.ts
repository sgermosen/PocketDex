/** Before a version of the server is published, this decides whether phones will take its models. It must say no whenever a phone would. */
import type { AssetPack, SignedManifest } from '@game/core';
import { describe, expect, it } from 'vitest';
import { openManifest } from '../../apps/mobile/src/services/assets/manifest.ts';
import { packProblems } from '../../infra/packs.mjs';
import { newKey, readKey, signed } from '../../packages/creature-factory/src/node/signing.ts';

const [ours, theirs] = [readKey(newKey()), readKey(newKey())];
const pack = (id: string): AssetPack => ({
  id,
  bytes: 7,
  files: [{ path: `creatures/${id}-1.glb`, sha256: 'ab'.repeat(32), bytes: 7 }],
});
const listOf = (...packs: AssetPack[]) => JSON.stringify({ version: 'v', createdAt: 1, packs });
const full = listOf(pack('core'), pack('puddle-harbor'));

function phoneTakes(list: SignedManifest, key = ours.publicKey): boolean {
  try {
    return !!openManifest(list, key);
  } catch {
    return false;
  }
}

describe('the list of packs of a server', () => {
  it('is fine when it carries our signature and has more than what the app brings along', () => {
    const list = signed(full, ours);
    expect(packProblems(list, ours.publicKey)).toEqual([]);
    expect(phoneTakes(list)).toBe(true);
    // copied with the end of the line
    expect(packProblems(list, `${ours.publicKey}\n`)).toEqual([]);
  });

  it('is empty on a server that was built without models, and also with nothing but the first globe', () => {
    const none = ['the server has no models: families only see the first globe'];
    // what apps/server/src/services/assets.ts answers for an empty folder
    const nothing = JSON.stringify({ version: 'none', createdAt: 0, packs: [] });
    expect(packProblems({ payload: nothing, signature: '', keyId: 'none' }, ours.publicKey)).toEqual(none);
    expect(packProblems(signed(listOf(), ours), ours.publicKey)).toEqual(none);
    expect(packProblems(signed(listOf(pack('core')), ours), ours.publicKey)).toEqual(none);
    const hollow = { ...pack('puddle-harbor'), files: [] };
    expect(packProblems(signed(listOf(pack('core'), hollow), ours), ours.publicKey)).toEqual(none);
  });

  it.each<[string, SignedManifest, string]>([
    ['has no signature', { ...signed(full, ours), signature: '' }, 'is not signed'],
    ['is signed with another key', signed(full, theirs), `signed with the key "${theirs.id}", but the apps only trust`],
    ['calls another key by our name', { ...signed(full, theirs), keyId: ours.id }, 'was changed after'],
    [
      'has one changed letter',
      { ...signed(full, ours), payload: full.replace('puddle', 'muddle') },
      'was changed after it had been signed',
    ],
    ['has a broken signature', { ...signed(full, ours), signature: 'AAAA' }, 'was changed after'],
    [
      'has a strange letter in its signature',
      { ...signed(full, ours), signature: signed(full, ours).signature.replace(/^.{9}/, '$&*') },
      'was changed after',
    ],
  ])('is refused, by phones too, when it %s', (_, list, sentence) => {
    expect(packProblems(list, ours.publicKey)).toEqual([expect.stringContaining(sentence)]);
    expect(phoneTakes(list)).toBe(false);
  });

  it.each([
    'no json',
    'null',
    '{}',
    '{"version":"v","createdAt":1}',
    full.replace('"v"', '1'),
    full.replace('"createdAt":1,', ''),
    full.replaceAll('ab', 'xy'),
    full.replace(/"sha256":("\w+")/, '"sha256":[$1]'),
    '{"version":"v","createdAt":1,"packs":[{"id":"puddle-harbor"}]}',
    full.replace('"id":"puddle-harbor"', '"id":7'),
    full.replaceAll('"bytes":7}', '"bytes":-7}'),
  ])('cannot be read when it says %s, whoever has signed it', (payload) => {
    const list = signed(payload, ours);
    expect(packProblems(list, ours.publicKey)).toEqual(['the list of models cannot be read']);
    expect(phoneTakes(list)).toBe(false);
  });

  it.each([
    [
      'a kind of file that no app knows',
      full.replace('harbor-1.glb', 'harbor-1.ktx2'),
      'creatures/puddle-harbor-1.ktx2',
    ],
    ['a file outside its folder', full.replace('creatures/puddle', '../puddle'), '../puddle-harbor-1.glb'],
    ['two dots in a name', full.replace('harbor-1.glb', 'harbor..glb'), 'creatures/puddle-harbor..glb'],
    [
      'a letter that is not allowed',
      full.replace('creatures/puddle', 'creatures/púddle'),
      'creatures/púddle-harbor-1.glb',
    ],
    ['a pack with a capital letter', full.replace('"id":"puddle', '"id":"Puddle'), 'Puddle-harbor'],
    ['a file of 65 MB', full.replaceAll('"bytes":7}', `"bytes":${65 * 2 ** 20}}`), 'creatures/core-1.glb'],
  ])('is refused as a whole, by phones too, because of %s', (_, payload, name) => {
    const list = signed(payload, ours);
    expect(packProblems(list, ours.publicKey)).toEqual([expect.stringContaining(`because of "${name}"`)]);
    expect(phoneTakes(list)).toBe(false);
  });

  it('may hold every kind of file that phones take, and no other', () => {
    for (const kind of ['glb', 'webp', 'png', 'json', 'm4a', 'mp3', 'ogg', 'wav', 'ktx2', 'txt', 'js', 'exe', 'avif']) {
      const list = signed(full.replaceAll('.glb', `.${kind}`), ours);
      expect([kind, packProblems(list, ours.publicKey).length === 0]).toEqual([kind, phoneTakes(list)]);
    }
  });

  it('cannot be read when the server sends something else', () => {
    for (const answer of [undefined, null, 'a web page', {}, { payload: 7 }])
      expect(packProblems(answer, ours.publicKey)).toEqual(['the list of models cannot be read']);
  });

  it('is never fine without a key to compare with', () => {
    for (const key of [undefined, '', 'YWJj', ours.publicKey.slice(0, 20), `${ours.publicKey.slice(0, -1)}AAAA`])
      expect(packProblems(signed(full, ours), key)).toEqual([expect.stringContaining('ASSET_PUBLIC_KEY')]);
  });
});
