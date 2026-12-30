import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGUAGES } from '@game/i18n';
import { expect, it } from 'vitest';
import { answers, beside, boot, festivals, intoPacks, page, shorter } from '../playable/build.ts';

const read = (name: string): string =>
  readFileSync(fileURLToPath(new URL(`../playable/${name}`, import.meta.url)), 'utf8');

it('works in any folder: no address begins at the root of the server', () => {
  expect(beside(`uri: "/assets/assets/model.glb"`)).toBe(`uri: "./assets/assets/model.glb"`);
  expect(beside("assetBaseUrl: '/viro/'")).toBe("assetBaseUrl: './viro/'");
  expect(beside('locateFile: (file) => `/$' + '{file}`')).toBe('locateFile: (file) => `./$' + '{file}`');
  // the version for people has short names
  expect(beside('locateFile:v=>`/$' + '{v}`')).toBe('locateFile:v=>`./$' + '{v}`');
  // an address of our server, a path in a comment and a longer path stay as they are
  expect(beside('go(`/$' + '{a}/$' + '{b}`)')).toBe('go(`/$' + '{a}/$' + '{b}`)');
  expect(beside('get("/v1/live") // see docs/assets/x')).toBe('get("/v1/live") // see docs/assets/x');
});

it('asks for a picture by its short name, and leaves letters beside the page', () => {
  const picture = 'assets/assets/generated/images/snoozle.0c5e1b2a3c4d5e6f0c5e1b2a3c4d5e6f.webp';
  const letters = 'assets/fonts/Baloo.9f5e1b2a3c4d5e6f0c5e1b2a3c4d5e6f.ttf';
  const { code, names } = shorter(`a = "./${picture}"; b = './${letters}'; c = "./assets/unknown.webp";`, [
    picture,
    letters,
  ]);
  expect(code).toBe('a = window.files["0c5e1b2a.webp"]; b = "./9f5e1b2a.ttf"; c = "./assets/unknown.webp";');
  expect([...names.values()]).toEqual(['0c5e1b2a.webp', '9f5e1b2a.ttf']);
  expect(() => shorter('', ['assets/without-a-sum.webp'])).toThrow('has no sum in its name');
});

it('gives sounds the kind that every host knows', () => {
  const sound = 'assets/assets/generated/sound/rain.1a2b3c4d5e6f0c5e1b2a3c4d5e6f0c5e.m4a';
  const { code, names } = shorter(`play("./${sound}")`, [sound]);
  expect(code).toBe('play("./1a2b3c4d.mp3")');
  expect(names.get(sound)).toBe('1a2b3c4d.mp3');
  // music stays a file and comes when it is played, a small noise travels with the pictures
  expect(shorter(`play("./${sound}")`, [sound], new Set([sound])).code).toBe('play(window.files["1a2b3c4d.mp3"])');
});

it('begins a new pack when one is full, and never cuts a file in two', () => {
  const file = (name: string, size: number) => ({ name, bytes: Buffer.alloc(size, name) });
  const packs = intoPacks([file('a', 30), file('b', 30), file('c', 300), file('d', 3)], 100).map((text) =>
    JSON.parse(text),
  );
  expect(packs.map((pack) => Object.keys(pack))).toEqual([['a', 'b'], ['c'], ['d']]);
  expect(Buffer.from(packs[1].c, 'base64')).toEqual(file('c', 300).bytes);
});

it('brings the guests of the festivals of the next five weeks, because no server can send them', () => {
  expect(festivals(Date.parse('2026-12-30T12:00:00Z'))).toEqual(['home-lights', 'lantern-friends']);
  expect(festivals(Date.parse('2026-05-22T12:00:00Z'))).toEqual(['together-days', 'long-light']);
  expect(festivals(Date.parse('2026-11-25T12:00:00Z'))).toEqual(['home-lights']);
});

it('answers like our server: the signed list, and the files of these packs by their sums', () => {
  const folder = mkdtempSync(join(tmpdir(), 'playable-'));
  mkdirSync(join(folder, 'creatures'));
  for (const name of ['glimmo', 'plumpo']) writeFileSync(join(folder, `creatures/${name}.glb`), name);
  const pack = (id: string, name: string) => ({
    id,
    bytes: 6,
    files: [{ path: `creatures/${name}.glb`, sha256: `sum-of-${name}`, bytes: 6 }],
  });
  const packs = [pack('core', 'plumpo'), pack('home-lights', 'glimmo')];
  const list = JSON.stringify({ payload: JSON.stringify({ packs }), signature: 'ours' });
  writeFileSync(join(folder, 'manifest.json'), list);
  const given = answers(folder, ['home-lights']).map(({ name, bytes }) => [name, bytes.toString()]);
  rmSync(folder, { recursive: true });
  expect(given).toEqual([
    ['manifest', list],
    ['sum-of-glimmo', 'glimmo'],
  ]);
});

it('unpacks everything before the game starts, and gives it models as if they lay beside the page', async () => {
  const model = Buffer.from([0x67, 0x6c, 0x54, 0x46, 0, 255, 128, 7]);
  const [pack = ''] = intoPacks([{ name: '0c5e1b2a.glb', bytes: model }]);
  const kept = new Map<string, Blob>();
  const bar = { style: { width: '0' } };
  let started = '';
  const over = new Promise<void>((done) => {
    const window: Record<string, unknown> = {
      addEventListener: () => undefined,
      fetch: async (url: string) => {
        if (url === 'files-1.json') return new Response(pack);
        if (url.startsWith('blob:')) throw new Error('This host does not let a page fetch blobs');
        return new Response(`the server's ${url}`);
      },
    };
    const document = {
      getElementById: () => bar,
      createElement: () => ({}),
      body: {
        append: ({ src }: { src: string }) => {
          started = src;
          done();
        },
      },
    };
    const address = {
      createObjectURL: (blob: Blob) => {
        kept.set(`blob:${kept.size}`, blob);
        return `blob:${kept.size - 1}`;
      },
    };
    const code = boot(read('boot.js'), [{ name: 'files-1.json', bytes: pack.length }], 'game-1.js');
    new Function('window', 'document', 'URL', code)(window, document, address);
    Object.assign(globalThis, { playable: window });
  });
  await over;
  const { playable } = globalThis as unknown as { playable: { files: object; fetch: typeof fetch } };
  Reflect.deleteProperty(globalThis, 'playable');
  expect(started).toBe('game-1.js');
  expect(bar.style.width).toBe('100%');
  expect(playable.files).toEqual({ '0c5e1b2a.glb': 'blob:0' });
  expect(kept.get('blob:0')?.type).toBe('model/gltf-binary');
  for (const address of ['blob:0', './viro/0c5e1b2a.glb'])
    expect(Buffer.from(await (await playable.fetch(address)).arrayBuffer())).toEqual(model);
  expect(await (await playable.fetch('./other.webp')).text()).toBe("the server's ./other.webp");
});

it('lets a mouse put down two thumbs one after the other, because the lantern needs both at once', () => {
  type Heard = { stopImmediatePropagation(): void; [key: string]: unknown };
  const listeners: Array<[kind: string, hear: (e: Heard) => void]> = [];
  /** The page hears everything first, then the place where the mouse is: like the gestures of the game, it only knows down and up. */
  const send = (kind: string, target: Thumb, how: object = { isTrusted: true, pointerType: 'mouse' }): void => {
    let stopped = false;
    const stopImmediatePropagation = (): void => {
      stopped = true;
    };
    for (const [heard, hear] of listeners)
      if (heard === kind && !stopped) hear({ target, stopImmediatePropagation, ...how });
    if (!stopped) target.held = kind === 'pointerdown' || (kind === 'pointermove' && target.held);
  };
  class Thumb {
    held = false;
    closest = (): Thumb => this;
    contains = (other: Thumb): boolean => other === this;
    dispatchEvent = ({ kind, how }: { kind: string; how: object }): void =>
      send(kind, this, { ...how, isTrusted: false });
  }
  class PointerEvent {
    readonly kind: string;
    readonly how: object;
    constructor(kind: string, how: object) {
      this.kind = kind;
      this.how = how;
    }
  }
  const window = { addEventListener: (...x: (typeof listeners)[number]) => listeners.push(x) };
  const document = { createElement: () => ({}), body: { append: () => undefined } };
  new Function('window', 'document', 'URL', 'PointerEvent', boot(read('boot.js'), [], 'game-1.js'))(
    window,
    document,
    {},
    PointerEvent,
  );
  const [big, small] = [new Thumb(), new Thumb()];
  const click = (thumb: Thumb, how?: object): void => {
    for (const kind of ['pointerdown', 'pointerup', 'lostpointercapture', 'pointerleave']) send(kind, thumb, how);
  };
  click(big);
  expect([big.held, small.held]).toEqual([true, false]);
  click(small);
  expect([big.held, small.held]).toEqual([true, true]);
  click(big);
  expect([big.held, small.held]).toEqual([false, true]);
  // a finger on a real screen lies where it lies
  click(small);
  click(small, { isTrusted: true, pointerType: 'touch' });
  expect([big.held, small.held]).toEqual([false, false]);
});

it('speaks every language of the game', () => {
  const words = JSON.parse(read('words.json')) as Record<string, Record<string, string>>;
  expect(Object.keys(words).sort()).toEqual(LANGUAGES.map(({ id }) => id).sort());
  for (const [language, texts] of Object.entries(words))
    expect(Object.keys(texts), language).toEqual(Object.keys(words.en ?? {}));
  const html = page(read('page.html'), words);
  expect(html).toMatch(/^<!DOCTYPE html>/);
  expect(html).not.toContain('{{');
  expect(html).toContain(words.es?.start);
  expect(() => page('{{nobody}}', words)).toThrow('nobody');
});
