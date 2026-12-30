import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { LegalBlock, LegalId, LegalLibrary, LegalWords } from '../../apps/mobile/src/contracts/legal.ts';
import { blocks, cutOff, DOCUMENTS, document, library, words } from '../legal-texts.mjs';

const FOLDER = new URL('../../docs/legal', import.meta.url).pathname;
const read = (name: string) => readFileSync(`${FOLDER}/${name}`, 'utf8');
const names = [
  ...new Set(
    [...DOCUMENTS.flatMap((id) => [`en/${id}.md`, `es/${id}.md`])]
      .map(read)
      .join('')
      .match(/{{[A-Z_]+}}/g),
  ),
];
const VALUES = Object.fromEntries(
  names.map((name) => [name.slice(2, -2), name.includes('WEBSITE') ? 'https://families.test' : 'Something']),
);
const texts = library(FOLDER, VALUES).texts as LegalLibrary;

const lines = (block: LegalBlock): LegalWords[] => {
  if (block.kind === 'list') return [...block.items];
  if (block.kind === 'table') return [...block.head, ...block.rows.flat()];
  return [block.words];
};
/** What a reader sees of the build of a text: which kinds follow each other, how many rows and points. */
const shape = (block: LegalBlock) => {
  if (block.kind === 'list') return `${block.style} ${block.items.length}`;
  if (block.kind === 'table') return `table ${block.rows.length} x ${block.rows[0]?.length}`;
  return block.kind === 'heading' ? `heading ${block.level}` : 'text';
};

describe('texts of docs/legal inside the app', () => {
  it.each(DOCUMENTS as LegalId[])('%s says the same in both languages', (id) => {
    expect(texts.es[id].blocks.map(shape)).toEqual(texts.en[id].blocks.map(shape));
    expect(texts.es[id].version).toBe(texts.en[id].version);
  });
  it.each(DOCUMENTS as LegalId[])('%s has no leftovers of Markdown, no empty value and only safe links', (id) => {
    for (const language of ['en', 'es'] as const)
      for (const word of texts[language][id].blocks.flatMap(lines).flat()) {
        expect(word.text).not.toMatch(/\*\*|\]\(|{{|`/);
        if (word.link) expect(word.link).toMatch(/^(https:\/\/|mailto:)/);
        if (word.document) expect(DOCUMENTS).toContain(word.document);
      }
  });
  it('asks for the consent with two empty boxes and keeps the notes for us out of the screen', () => {
    for (const language of ['en', 'es'] as const) {
      const consent = texts[language]['parental-consent'].blocks;
      const all = JSON.stringify(consent);
      expect(consent.filter((block) => block.kind === 'list').map(shape)).toEqual(['boxes 2']);
      expect(all).toContain('{nickname}');
      expect(all).not.toMatch(/Buttons|Botones|For the screen|Para la pantalla|\{link\}|\{hours\}/);
      expect(all).toContain('"document":"privacy-notice"');
    }
  });
});

describe('a store build', () => {
  const source = (status: string) =>
    `---\ndocument: refunds\nversion: 2026-12-24\nlanguage: en\nstatus: ${status}\n---\n\nWrite to {{SUPPORT_EMAIL}}.\n`;
  it('knows drafts and missing values, also when a value is only an example', () => {
    expect(document(source('DRAFT. No lawyer yet.'), 'refunds', { SUPPORT_EMAIL: 'help@families.test' })).toMatchObject(
      {
        approved: false,
        missing: [],
        text: { draft: true },
      },
    );
    expect(document(source('APPROVED'), 'refunds', { SUPPORT_EMAIL: 'help@example.com' })).toMatchObject({
      approved: true,
      missing: ['SUPPORT_EMAIL'],
      text: { draft: true },
    });
    expect(document(source('APPROVED 2027-02-01'), 'refunds', { SUPPORT_EMAIL: 'help@families.test' })).toMatchObject({
      approved: true,
      missing: [],
      text: { draft: false, version: '2026-12-24' },
    });
  });
  it('notices an address that would be cut at a # without a word', () => {
    const file = (address: string) =>
      `# Never commit this file. A # needs quotes\nOPERATOR_NAME=Ada Otter\nOPERATOR_ADDRESS=${address}\n`;
    for (const address of ['Calle 5 #12', 'Calle 5#12']) {
      expect(cutOff(file(address))).toEqual([expect.stringMatching(/^OPERATOR_ADDRESS in .* needs quotes/)]);
      for (const quote of ['"', "'"]) expect(cutOff(file(`${quote}${address}${quote}`))).toEqual([]);
    }
    expect(cutOff(file('Lantern Lane 5'))).toEqual([]);
  });
  it('names every problem of the real texts once', () => {
    const { problems } = library(FOLDER, {}) as { problems: string[] };
    expect(new Set(problems).size).toBe(problems.length);
    expect(problems).toContain('OPERATOR_NAME is empty or still an example');
  });
});

describe('the reader for these texts', () => {
  it('splits a line into plain, bold and linked pieces', () => {
    expect(words('Read **the [rules](community-rules.md)** or write to help@families.test.')).toEqual([
      { text: 'Read ' },
      { text: 'the ', bold: true },
      { text: 'rules', bold: true, document: 'community-rules' },
      { text: ' or write to ' },
      { text: 'help@families.test', link: 'mailto:help@families.test' },
      { text: '.' },
    ]);
  });
  it('refuses what a screen could not show, instead of showing it wrongly', () => {
    expect(() => blocks('![a picture](x.png)')).toThrow('cannot show');
    expect(() => words('[old](nothing.md)')).toThrow('leads nowhere');
    expect(() => blocks('- one\ntwo')).toThrow('empty line');
  });
});
