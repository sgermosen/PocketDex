import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LANGUAGES } from '@game/i18n';
import { expect, it } from 'vitest';
import { beside, page } from '../playable/build.ts';

const read = (name: string): string =>
  readFileSync(fileURLToPath(new URL(`../playable/${name}`, import.meta.url)), 'utf8');

it('works in any folder: no address begins at the root of the server', () => {
  expect(beside('<script src="/_expo/static/js/a.js">')).toBe('<script src="./_expo/static/js/a.js">');
  expect(beside(`uri: "/assets/assets/model.glb"`)).toBe(`uri: "./assets/assets/model.glb"`);
  expect(beside("assetBaseUrl: '/viro/'")).toBe("assetBaseUrl: './viro/'");
  expect(beside('locateFile: (file) => `/$' + '{file}`')).toBe('locateFile: (file) => `./$' + '{file}`');
  // an address of our server and a path in a comment stay as they are
  expect(beside('get("/v1/live") // see docs/assets/x')).toBe('get("/v1/live") // see docs/assets/x');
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
