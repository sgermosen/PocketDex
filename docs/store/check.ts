/**
 * Checks the store texts before somebody pastes them into a console: `npm run store:check`.
 * With `--release` every number in the texts must also be true for the content of this build.
 * A box is a code block that starts with ```text <field>. The limits and their sources are in README.md.
 */
import { readdirSync } from 'node:fs';
import { forbiddenWord, rawContentIn, WHY_NOT } from '@game/content';
import { storeProductId } from '@game/core';
import { boxes, CAPTIONS, read } from './boxes.ts';
import { buttonsMissingIn } from './buttons.ts';

const here = new URL('./', import.meta.url);
const release = process.argv.includes('--release');
let errors = 0;
const error = (where: string, message: string): void => {
  errors++;
  console.log(`ERROR   ${where}: ${message}`);
};
/** True only when the game is finished. Before a release it is a reminder, at the release a mistake. */
const promise = (where: string, message: string): void =>
  release ? error(where, message) : console.log(`later   ${where}: ${message}`);

interface Rule {
  /** Longest text, or longest text of each line. */
  max: number | number[];
  /** 'bytes' where the store counts bytes. */
  unit?: 'bytes';
  /** Exactly so many lines. */
  lines?: number;
}
const RULES: Record<string, Rule> = {
  'apple.name': { max: 30 },
  'apple.subtitle': { max: 30 },
  'apple.promotional': { max: 170 },
  'apple.keywords': { max: 100, unit: 'bytes' },
  'apple.event': { max: [30, 50, 120], lines: 3 },
  'google.title': { max: 30 },
  'google.short': { max: 80 },
  'google.release': { max: 500 },
  'both.description': { max: 4000 },
  'both.update.small': { max: 500 },
  'both.update.festival': { max: 500 },
  'both.captions': { max: Array(CAPTIONS.lines).fill(CAPTIONS.longest), lines: CAPTIONS.lines },
  'both.overlays': { max: Array(8).fill(30), lines: 8 },
  'both.products': { max: 4000 },
};
/** Notes for the people who test at the stores: long, never public, and in English. */
const NOTES: Record<string, Rule> = { 'apple.review': { max: 4000, unit: 'bytes' }, 'google.access': { max: 500 } };

/** Whole words only, also next to letters such as ñ. */
const any = (list: string): RegExp => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, 'iu');
/** What only a store forbids. The words that we write nowhere are in packages/content/src/words.ts. */
const NEVER: Array<[why: string, words: RegExp]> = [
  // App Review guideline 5.1.4: outside the Kids category a text may not say that children are the main audience
  ['names children as the audience', any('kids?|child(?:ren)?|toddlers?|preschool\\p{L}*')],
  ['names children as the audience', any('niñ[oa]s?|infantil\\p{L}*|peques?|hij[oa]s?')],
  [
    'promises health or school success',
    any('health\\p{L}*|fitness|calm(?:s|ing)|calori\\p{L}*|educati\\p{L}*|learn\\p{L}*'),
  ],
  ['promises health or school success', any('saludable\\p{L}*|terap\\p{L}*|educativ\\p{L}*|aprend\\p{L}*')],
  ['names another platform', any('android|iphone|ipad|ios|google|apple|app store')],
  ['shows a price', /[$€£]\s?\d|\d\s?[$€£]|\d[.,]\d\d(?!\d)/],
  ['has an emoji', /\p{Extended_Pictographic}/u],
];
/** Google allows none of these in a title, and they are weak everywhere. */
const BOASTS = any('free|best|top|new|sale|no ads|gratis|mejor|nuev[oa]s?|oferta|sin anuncios');
const SHORT = ['apple.name', 'apple.subtitle', 'google.title', 'google.short'];

const size = (text: string, unit?: 'bytes'): number => (unit ? Buffer.byteLength(text) : [...text].length);
function measure(where: string, text: string, { max, unit, lines }: Rule): void {
  const parts = Array.isArray(max) ? text.split('\n') : [text];
  if (lines && parts.length !== lines) error(where, `has ${parts.length} lines instead of ${lines}`);
  parts.forEach((part, i) => {
    const limit = Array.isArray(max) ? (max[i] ?? 0) : max;
    const have = size(part, unit);
    if (have > limit) error(where, `has ${have} ${unit ?? 'characters'}, at most ${limit} are allowed: ${part}`);
    else if (!Array.isArray(max)) console.log(`ok      ${where}: ${have} of ${limit}`);
  });
}
function words(where: string, text: string, language: string): void {
  const forbidden = forbiddenWord(text, language);
  if (forbidden) error(where, `"${forbidden.word}" ${WHY_NOT[forbidden.why]}`);
  for (const [why, pattern] of NEVER) {
    const found = pattern.exec(text);
    if (found) error(where, `"${found[0]}" ${why}`);
  }
}

const NUMBERS: Record<string, number> = { eight: 8, twelve: 12, ocho: 8, doce: 12 };
/** A number in a text and what the game really has. */
function count(where: string, text: string, pattern: RegExp, have: number, exact: boolean): void {
  const word = pattern.exec(text)?.[1]?.toLowerCase();
  const said = word === undefined ? Number.NaN : (NUMBERS[word] ?? Number(word));
  if (Number.isNaN(said)) error(where, `no longer says ${pattern}`);
  else if (exact ? said !== have : said >= have) promise(where, `promises ${word}, this build has ${have}`);
}

const fields = Object.keys(RULES);
for (const language of ['en', 'es']) {
  const file = `LISTING_${language.toUpperCase()}.md`;
  const texts = boxes(file);
  const raw = rawContentIn(language);
  for (const field of fields) if (!texts.has(field)) error(`${file} ${field}`, 'is missing');
  for (const [field, text] of texts) {
    const where = `${file} ${field}`;
    const rule = RULES[field];
    if (!rule) error(where, 'is not a known field');
    else measure(where, text, rule);
    words(where, text, language);
    if (SHORT.includes(field)) {
      const boast = BOASTS.exec(text);
      if (boast) error(where, `"${boast[0]}" is not allowed in a title`);
    }
  }

  const keywords = (texts.get('apple.keywords') ?? '').split(',');
  const visible = `${texts.get('apple.name')} ${texts.get('apple.subtitle')}`.toLowerCase().split(/[^\p{L}]+/u);
  for (const word of keywords) {
    if (word.trim() !== word || word.length < 3)
      error(`${file} apple.keywords`, `"${word}" is too short or has a space`);
    if (visible.includes(word)) error(`${file} apple.keywords`, `"${word}" is already in the name or the subtitle`);
  }

  const description = texts.get('both.description') ?? '';
  const at = `${file} both.description`;
  count(at, description, /(?:more than|más de) (\d+) Brumigos/i, raw.species.length, false);
  count(at, description, /(\w+) (?:magic globes|globos mágicos)/i, raw.realms.length, true);
  count(at, description, /(twelve|doce) (?:festivals|festivales)/i, raw.events.length, true);

  const event = (texts.get('apple.event') ?? '').split('\n')[0]!;
  if (!raw.events.some((e) => e.name === event)) promise(`${file} apple.event`, `no festival is called "${event}"`);

  const forSale = new Map(raw.offers.filter((o) => o.section === 'family').map((o) => [storeProductId(o.id), o.name]));
  for (const line of (texts.get('both.products') ?? '').split('\n')) {
    const [id = '', name = '', text = ''] = line.split('|').map((part) => part.trim());
    const where = `${file} product ${id}`;
    const inGame = forSale.get(id);
    if (!forSale.delete(id)) error(where, 'is not in the family store of the game');
    else if (inGame !== name) (language === 'en' ? error : promise)(where, `is called "${inGame}" in the game`);
    measure(where, `${name}\n${text}`, { max: [30, 45], lines: 2 });
  }
  for (const id of forSale.keys()) error(`${file} product ${id}`, 'is missing');
}

const notes = boxes('REVIEW_NOTES.md');
for (const [field, rule] of Object.entries(NOTES)) {
  const text = notes.get(field);
  if (text === undefined) error(`REVIEW_NOTES.md ${field}`, 'is missing');
  else {
    measure(`REVIEW_NOTES.md ${field}`, text, rule);
    // a tester who does not find a button sends the app back
    for (const button of buttonsMissingIn(text))
      promise(`REVIEW_NOTES.md ${field}`, `no button and no text in the app is called "${button}"`);
  }
}
for (const file of readdirSync(new URL('notes/', here)).filter((f) => f.endsWith('.txt'))) {
  const text = read(`notes/${file}`).trim();
  measure(`notes/${file}`, text, { max: 500 });
  words(`notes/${file}`, text, file.slice(0, 2));
}

/** Every {{PLACEHOLDER}} is explained in one table of README.md. */
const listed = new Set(
  [...read('README.md').matchAll(/^\| `\{\{.*$/gm)].flatMap(([row]) => row.match(/\{\{\w+\}\}/g) ?? []),
);
const documents = readdirSync(here).filter((f) => f.endsWith('.md'));
for (const file of [...documents, '../MARKETING.md', '../ROADMAP.md'])
  for (const name of new Set(read(file).match(/\{\{\w+\}\}/g)))
    if (!listed.has(name)) error(file, `${name} is not in the table of README.md`);

console.log(errors ? `${errors} problems` : 'Everything fits.');
process.exitCode = errors ? 1 : 0;
