import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LANGUAGES } from '@game/i18n';
import { expect, it } from 'vitest';
import { beside, page, REFUSED, shorter, UNPACK } from '../playable/build.ts';

const read = (name: string): string =>
  readFileSync(fileURLToPath(new URL(`../playable/${name}`, import.meta.url)), 'utf8');

it('works in any folder: no address begins at the root of the server', () => {
  expect(beside(`uri: "/assets/assets/model.glb"`)).toBe(`uri: "./assets/assets/model.glb"`);
  expect(beside("assetBaseUrl: '/viro/'")).toBe("assetBaseUrl: './viro/'");
  expect(beside('locateFile: (file) => `/$' + '{file}`')).toBe('locateFile: (file) => `./$' + '{file}`');
  // an address of our server and a path in a comment stay as they are
  expect(beside('get("/v1/live") // see docs/assets/x')).toBe('get("/v1/live") // see docs/assets/x');
});

it('gives every file a short name', () => {
  const file = 'assets/assets/generated/images/snoozle.0c5e1b2a3c4d5e6f0c5e1b2a3c4d5e6f.webp';
  const { code, names } = shorter(`module.exports = "./${file}"; const other = "./assets/unknown.webp";`, [file]);
  expect(code).toBe('module.exports = "./files/0c5e1b2a.webp"; const other = "./assets/unknown.webp";');
  expect([...names]).toEqual([[file, 'files/0c5e1b2a.webp']]);
  expect(() => shorter('', ['assets/without-a-sum.webp'])).toThrow('has no sum in its name');
});

it('gives the game a model that travelled as text', async () => {
  const model = Buffer.from([0x67, 0x6c, 0x54, 0x46, 0, 255, 128, 7]);
  const asked: string[] = [];
  const load = async (url: string) => {
    asked.push(url);
    return url.endsWith('.json') ? Response.json({ base64: model.toString('base64') }) : new Response('as it is');
  };
  const window: { fetch: (url: string) => Promise<Response> } = { fetch: load };
  new Function('window', UNPACK.replaceAll(/<\/?script>/g, ''))(window);
  expect(Buffer.from(await (await window.fetch('./assets/a.glb')).arrayBuffer())).toEqual(model);
  expect(await (await window.fetch('./assets/a.webp')).text()).toBe('as it is');
  expect(asked).toEqual(['./assets/a.glb.json', './assets/a.webp']);
  expect(['a.glb', 'viro-web.data', 'a.data.json', 'a.webp'].map((name) => REFUSED.test(name))).toEqual([
    true,
    true,
    false,
    false,
  ]);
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
