import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, it, vi } from 'vitest';
import { readLicences } from '../src/services/licences.ts';

const { readBytes } = vi.hoisted(() => ({ readBytes: vi.fn() }));
vi.mock('../src/stage/files/bytes', () => ({ readBytes }));

it('reads out of the app whose work is in it', async () => {
  // Like Metro: `require` of a file that belongs to the app gives back its number.
  createRequire(import.meta.url).extensions['.data'] = (module) => {
    module.exports = 77;
  };
  readBytes.mockImplementation(
    async () => new Uint8Array(readFileSync(new URL('../assets/licences.data', import.meta.url))),
  );

  const { parts, texts } = await readLicences();
  const zustand = parts.find(({ name }) => name === 'zustand');
  expect(zustand).toMatchObject({ licence: 'MIT', owners: ['Copyright (c) 2019 Paul Henschel'] });
  expect(texts[zustand?.text ?? -1]).toContain('Permission is hereby granted, free of charge');
  // letters beyond English arrive whole
  expect(parts.find(({ name }) => name === 'FreeType')?.owners).toEqual(['The FreeType Project']);
  expect(texts.join()).toContain('copyright © 2015 and 2026 The FreeType Project');

  await readLicences();
  expect(readBytes.mock.calls).toEqual([[77], [77]]);
});
