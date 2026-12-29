import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { examineLook, type Look } from '../src/index.ts';
import { SAMPLES } from '../src/look/samples.ts';
import { LOOKS, VOCABULARY } from '../src/node/paths.ts';
import { freshReadme } from '../src/node/reference.ts';
import { vocabularySheets } from '../src/node/vocabulary.ts';

const errors = (look: Partial<Look>, id: string): string[] =>
  examineLook(look, id, { kind: look.face ? 'creatures' : 'props' })
    .problems.filter((p) => p.level === 'error')
    .map((p) => p.message);

describe('every word an artist can use', () => {
  it.each(Object.keys(SAMPLES))('%s: every example can be built', (topic) => {
    const samples = SAMPLES[topic]();
    expect(samples.length).toBeGreaterThan(15);
    for (const { title, look } of samples) expect(errors(look, title), title).toEqual([]);
  });

  it('is on one of the pictures in the guide', () => {
    const guide = readFileSync(`${LOOKS}README.md`, 'utf8');
    const drawn = vocabularySheets();
    for (const [file] of drawn) {
      expect(guide).toContain(`vocabulary/${file}`);
      expect(
        readFileSync(VOCABULARY + file)
          .subarray(8, 12)
          .toString(),
      ).toBe('WEBP');
    }
    const titles = new Set(drawn.flatMap(([, samples]) => samples.map((s) => s.title)));
    for (const samples of Object.values(SAMPLES)) for (const { title } of samples()) expect(titles).toContain(title);
  });
});

describe('the guide for artists', () => {
  const { now, fresh } = freshReadme();

  it('has an up-to-date reference: npm run reference -w @game/creature-factory', () => {
    expect(now).toBe(fresh);
  });

  const body = { id: 'body', shape: 'ball', r: 0.5, at: [0, 0.5, 0] };
  const pal = Object.fromEntries([...'abcdef'].map((letter) => [letter, '#f2b14c']));
  const wrong = (look: object): string[] => errors({ pal, face: {}, ...look }, 'example');

  it('shows single parts and paints that work', () => {
    const inline = [...now.matchAll(/`(\{ "(?:use|shape|p)".*?\})`/g)]
      .map((m) => m[1])
      .filter((t) => !t.includes('...'));
    expect(inline.length).toBeGreaterThan(180);
    for (const text of inline) {
      const part = JSON.parse(text) as Record<string, unknown>;
      expect(wrong({ parts: part.p ? [{ ...body, paint: [part] }] : [body, part] }), text).toEqual([]);
    }
  });

  it('shows larger pieces that work', () => {
    const blocks = [...now.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => m[1]).filter((t) => !t.includes('...'));
    expect(blocks.length).toBeGreaterThan(5);
    for (const block of blocks) {
      const value = JSON.parse(block.trim().startsWith('"') ? `{${block}}` : block) as Partial<Look> &
        Record<string, unknown>;
      if (value.extends) continue;
      const look = value.parts
        ? value
        : value.face
          ? { ...value, parts: [body] }
          : { parts: value.paint ? [{ ...body, ...value }] : value.id === 'body' ? [value] : [body, value] };
      expect(wrong({ ...look, id: 'example' }), block.slice(0, 200)).toEqual([]);
    }
  });
});
