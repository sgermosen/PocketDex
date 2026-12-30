import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type AssetEntry, keep, readIndex, takeOver, writeOutput } from '../src/node/output.ts';

/** What the last published version has: one creature with its picture and its shape in the Mist. */
let published: string;
let here: string;
let otter: AssetEntry;
beforeEach(() => {
  published = `${mkdtempSync(join(tmpdir(), 'published-'))}/`;
  here = `${mkdtempSync(join(tmpdir(), 'assets-'))}/`;
  otter = {
    ...{ id: 'otter', kind: 'creatures', height: 1, triangles: 1, joints: 1, clips: {}, attach: {} },
    ...{ key: 'recipe of the otter', bounds: { min: [0, 0, 0], max: [1, 1, 1] } },
    ...writeOutput('creatures/otter.glb', 'the model', published),
    picture: writeOutput('creatures/otter.webp', 'its picture', published),
    mist: writeOutput('creatures/otter.mist.webp', 'its shape', published),
  } as AssetEntry;
  writeOutput('index.json', JSON.stringify({ key: 'public', assets: [otter] }), published);
});
afterEach(() => {
  for (const folder of [published, here]) rmSync(folder, { recursive: true, force: true });
});

describe('what a build finds from the last time', () => {
  it('is known by kind and name', () => {
    expect(readIndex(published)).toEqual(new Map([['creatures/otter', otter]]));
    expect(readIndex(here)).toEqual(new Map());
  });

  it('is forgotten when the file has another size, or is gone', () => {
    writeFileSync(`${published}creatures/otter.webp`, 'half');
    expect(readIndex(published).get('creatures/otter')?.picture).toBeUndefined();
    rmSync(`${published}creatures/otter.glb`);
    expect(readIndex(published)).toEqual(new Map());
  });
});

describe('a published model', () => {
  it('goes into the next version byte for byte', () => {
    expect(takeOver(otter, published, here)).toEqual(otter);
    expect(readFileSync(`${here}creatures/otter.glb`, 'utf8')).toBe('the model');
    expect(readFileSync(`${here}creatures/otter.mist.webp`, 'utf8')).toBe('its shape');
  });

  it('is made again when one of its bytes has changed, and so is a picture', () => {
    writeFileSync(`${published}creatures/otter.webp`, 'its pictura');
    const { picture, ...rest } = otter;
    expect(takeOver(otter, published, here)).toEqual(rest);
    writeFileSync(`${published}creatures/otter.glb`, 'the model?');
    expect(takeOver(otter, published, here)).toBeUndefined();
  });

  it('comes before the one of the cache, but only when it was made from the same recipe', () => {
    const cached = { ...otter, sha256: 'drawn by another machine' };
    const before = new Map([['creatures/otter', cached]]);
    const known = (shelves: Parameters<typeof keep>[2], name = 'creatures/otter') =>
      keep(name, otter.key, shelves, published, here);
    expect(known({ published: readIndex(published), before })).toEqual({ entry: otter, published: true });
    const old = new Map([['creatures/otter', { ...otter, key: 'its recipe of last year' }]]);
    expect(known({ published: old, before })).toEqual({ entry: cached, published: false });
    expect(known({ published: old, before: old })).toBeUndefined();
    expect(known({ published: old, before }, 'creatures/whale')).toBeUndefined();
  });
});
