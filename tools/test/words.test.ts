/**
 * Rules E10 and E11 of docs/ENGAGEMENT.md for everything that people read outside of the game: letters, web pages, reasons
 * for permissions, legal texts and the stores. The game itself has the same check in packages/i18n and packages/content.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Why } from '@game/content';
import { FORBIDDEN_WORDS, forbiddenWord, WHY_NOT } from '@game/content';
import { parseSync } from 'vite';
import { describe, expect, it } from 'vitest';

/** A file that moves or comes new changes this list, too. The tests below notice both. */
const PLACES = [
  'apps/mobile/plugins/texts/en.json',
  'apps/mobile/plugins/texts/es.json',
  'apps/server/src/mail/texts.ts',
  'apps/server/src/routes/link-texts.ts',
  'apps/server/src/services/approval-texts.ts',
  'apps/server/src/services/letters.ts',
  'infra/pages.mjs',
  'tools/album-page/words.json',
  'tools/playable/words.json',
];
/**
 * Where such a file could come new. The two packages for texts have tests of their own, and what is generated comes from
 * texts that are read here.
 */
const PROGRAMS = ['apps', 'infra', 'packages', 'tools'];
const NOT_HERE =
  /(^|\/)(\.[^/]+|node_modules|test|generated|dist[^/]*|build|assets|public|android|ios)$|^packages\/(content|i18n)$/;

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (file: string): string => readFileSync(join(root, file), 'utf8');
const filesIn = (folder: string, ending: RegExp): string[] =>
  readdirSync(join(root, folder))
    .filter((name) => ending.test(name))
    .map((name) => `${folder}/${name}`);
const languages = Object.keys(FORBIDDEN_WORDS);

interface Text {
  text: string;
  /** Unknown when neither the file nor anything around the text has the name of a language. */
  language?: string;
}
type Node = { type: string; [part: string]: unknown };

/** "en" in `const en = …` and in `{ en: … }`. */
function languageIn(name: unknown): string | undefined {
  const { name: written, value: quoted } = name as Node;
  return languages.find((one) => one === written || one === quoted);
}
/** Every text in a program as the parser sees it: no comments, no names of modules, no keys. */
function textsIn(tree: unknown, language?: string): Text[] {
  if (!tree || typeof tree !== 'object') return [];
  if (Array.isArray(tree)) return tree.flatMap((one) => textsIn(one, language));
  const node = tree as Node;
  switch (node.type) {
    case 'ImportDeclaration':
      return [];
    case 'Literal':
    case 'JSXText':
      return typeof node.value === 'string' ? [{ text: node.value, language }] : [];
    case 'TemplateLiteral': {
      const parts = node.quasis as Array<{ value: { cooked: string } }>;
      const text = parts.map((part) => part.value.cooked).join('…');
      return [{ text, language }, ...textsIn(node.expressions, language)];
    }
    case 'VariableDeclarator':
      return textsIn(node.init, languageIn(node.id) ?? language);
    case 'Property':
      return textsIn(node.value, languageIn(node.key) ?? language);
    default:
      return Object.values(node).flatMap((part) => textsIn(part, language));
  }
}

/** What people read in a file. */
function textsOf(file: string, source = read(file)): Text[] {
  const language = languages.find((one) => new RegExp(`[/_]${one}[-./]`, 'i').test(file));
  if (/\.(md|txt)$/.test(file))
    return source
      .replace(/[*_]/g, '')
      .split(/\n{2,}|\n(?=[|#-])/)
      .map((text) => ({ text, language }));
  const { program, errors } = file.endsWith('.json') ? parseSync('data.js', `(${source})`) : parseSync(file, source);
  if (errors[0]) throw new Error(`${file}: ${errors[0].message}`);
  return textsIn(program, language);
}

/** `whys` as in forbiddenWord. A text of an unknown language is compared with all lists. */
function faultsIn(file: string, texts: Text[], whys?: readonly Why[]): string[] {
  const faults = texts.flatMap(({ text, language }) =>
    (language ? [language] : languages).map((one) => forbiddenWord(text, one, whys)),
  );
  return [...new Set(faults.flatMap((found) => (found ? [`${file}: "${found.word}" ${WHY_NOT[found.why]}`] : [])))];
}

/** Letters that English does not have. Everything for people is there in all languages, what is only for us is English. */
const FOREIGN = /[¿¡]|(?![a-z])\p{L}/iu;
/** A whole sentence: not a single word, a list of towns, a pattern, or English with a name in it that has an accent. */
function isForPeople({ text }: Text): boolean {
  const withoutNames = text.replace(/(?<=[^.!?…] )\p{Lu}\p{L}*/gu, '');
  return FOREIGN.test(withoutNames) && /(\S+\s+){3}/.test(text) && /[¿¡]|[.!?…]["”»)]*\s*$/.test(text);
}

function* programsIn(folder: string): Generator<string> {
  for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
    const path = `${folder}/${entry.name}`;
    if (NOT_HERE.test(path)) continue;
    if (entry.isDirectory()) yield* programsIn(path);
    else if (/\.(json|[cm]?[jt]sx?)$/.test(path)) yield path;
  }
}

describe('no word of other games, of pressure or of guilt', () => {
  it.each(PLACES)('in %s', (file) => {
    expect(existsSync(join(root, file)), `${file} is gone. Write into PLACES where its texts are now`).toBe(true);
    const texts = textsOf(file);
    expect(texts.length, `${file} holds no texts any more. Take it out of PLACES`).toBeGreaterThan(0);
    expect(faultsIn(file, texts)).toEqual([]);
  });

  /** "Damage" and other words of the law are fine here. */
  it.each(languages)('in the legal texts in %s', (language) => {
    const files = filesIn(`docs/legal/${language}`, /\.md$/);
    expect(files.length).toBeGreaterThan(0);
    expect(files.flatMap((file) => faultsIn(file, textsOf(file), ['pressure', 'guilt']))).toEqual([]);
  });

  /** Only the boxes that are pasted into a store. `npm run store:check` looks at everything else, too. */
  it('in the texts for the stores', () => {
    const boxes = (file: string): Text[] =>
      [...read(file).matchAll(/^```text \S+\n([\s\S]*?)\n```$/gm)].flatMap(([, box]) => textsOf(file, box));
    const listings = filesIn('docs/store', /^LISTING_/);
    expect(listings).toHaveLength(languages.length);
    for (const file of listings) expect(boxes(file).length, file).toBeGreaterThan(0);
    expect(listings.flatMap((file) => faultsIn(file, boxes(file)))).toEqual([]);
    expect(filesIn('docs/store/notes', /\.txt$/).flatMap((file) => faultsIn(file, textsOf(file)))).toEqual([]);
  });
});

it('every file that speaks to people is on the list', () => {
  const files = PROGRAMS.flatMap((folder) => [...programsIn(folder)]);
  expect(files.length).toBeGreaterThan(500);
  const speaking = files.filter((file) => {
    const source = read(file);
    return FOREIGN.test(source) && textsOf(file, source).some(isForPeople);
  });
  const others = speaking.filter((file) => !PLACES.includes(file));
  expect(others, 'write it into PLACES at the top of this test, so that its words are checked').toEqual([]);
  // the search would find all of them by itself, only what is English alone it cannot see
  expect(PLACES.filter((file) => !speaking.includes(file))).toEqual(['apps/mobile/plugins/texts/en.json']);
});

describe('the check', () => {
  const pressure = (file: string) => [`${file}: "Hurry up" puts pressure on people`];
  const guilt = (file: string) => [`${file}: "triste porque no viniste" makes people feel guilty`];
  const faultsOf = (file: string, source: string, whys?: readonly Why[]) => faultsIn(file, textsOf(file, source), whys);

  it.each([
    ['in single quotes', 'letters.ts', `const subject = 'Hurry up, only today!';`],
    ['in double quotes, deep inside', 'letters.ts', `const en = { mail: (n: number) => ({ body: ["Hurry up!"] }) };`],
    ['around a value', 'letters.ts', `const body = [\`Hurry up, \${name}, only today!\`];`],
    ['on a screen', 'Page.tsx', 'export const Page = () => <p>Hurry up, only today!</p>;'],
    [
      'after a quote in a comment or a pattern',
      'pages.mjs',
      `// it's\nconst safe = /["']/g;\nexport const title = 'Hurry up';`,
    ],
    ['in data', 'words.json', '{ "en": { "type": "about", "about": ["Hurry up, only today!"] } }'],
    ['in bold and across lines', 'docs/legal/en/terms.md', '# Terms\n\nLook here: **Hurry\nup**, only today!'],
  ])('finds a text %s', (_, file, source) => {
    expect(faultsOf(file, source)).toEqual(pressure(file));
  });

  it('knows the language of a text from what is around it, or tries them all', () => {
    const sad = 'Tu amigo está triste porque no viniste';
    for (const source of [
      `const es = { body: ['${sad}'] };`,
      `const all = { es: () => '${sad}' };`,
      `const body = '${sad}';`,
    ])
      expect(faultsOf('letters.ts', source), source).toEqual(guilt('letters.ts'));
    expect(faultsOf('letters.ts', `const en = { body: ['${sad}'] };`)).toEqual([]);
    expect(faultsOf('texts/es.json', JSON.stringify({ camera: sad }))).toEqual(guilt('texts/es.json'));
    expect(faultsOf('docs/legal/es/terms.md', sad)).toEqual(guilt('docs/legal/es/terms.md'));
  });

  it('leaves the words of the law to the lawyers', () => {
    const file = 'docs/legal/en/terms.md';
    expect(faultsOf(file, 'We answer for damage to life and health.', ['pressure', 'guilt'])).toEqual([]);
    expect(faultsOf(file, 'We answer for damage to life and health.')).toHaveLength(1);
  });

  it('does not read comments, names of modules and keys', () => {
    const source = `// hurry up\nimport { es } from './evolution.ts';\nexport const texts = { 'hurry up': es };`;
    expect(faultsOf('letters.ts', source)).toEqual([]);
  });

  it('does not take a broken file for one without texts', () => {
    expect(() => faultsOf('letters.ts', `const body = 'Hurry up`)).toThrow('letters.ts: ');
  });

  it('tells sentences for people from everything else with an accent', () => {
    const speaks = (text: string) => isForPeople({ text });
    for (const text of [
      '¿Guardamos tu familia de Mirabrilla?',
      'Nos vemos mañana en el parque.',
      'Você pode voltar quando quiser.',
    ])
      expect(speaks(text), text).toBe(true);
    for (const text of [
      'You can come back whenever you want.',
      'contraseña',
      'München = Munich; Nürnberg = Nuremberg; Köln = Cologne',
      'uno dos tres cuatro cinco seis dieciséis',
      'Copyright 2024 The Göteborg Library and many others.',
      'niñ[oa]s?|hij[oa]s?',
    ])
      expect(speaks(text), text).toBe(false);
  });
});
