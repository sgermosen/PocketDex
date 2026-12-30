/**
 * Brings the texts of docs/legal into the app: privacy notice, consent, terms and the others, in both languages.
 *
 *   npm run legal                 texts for development. Missing names stay visible and the screen says "draft"
 *   npm run legal -- --release    for a store build: refused while a value is missing or a lawyer has not approved a text
 *
 * Names and addresses such as {{OPERATOR_NAME}} come from the environment (LEGAL_OPERATOR_NAME), from infra/operator.env,
 * which never goes into git, or from brand.json. docs/legal/README.md, section 3, explains each value. infra/pages.mjs
 * makes the web pages from the same files.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { isStarted } from './started.mjs';

export const LANGUAGES = ['en', 'es'];
/** "Delete your account" is a web page only: inside the app there is a button. */
export const DOCUMENTS = [
  'privacy-notice',
  'privacy-for-children',
  'parental-consent',
  'terms-of-use',
  'refunds',
  'community-rules',
  'before-the-first-walk',
];
/** The consent file also holds two emails. The app shows only the part for its screen, without the notes for us. */
const SCREEN_PART = /^## (?:Text|Texto) 2\b/;
const NOTE_FOR_US = /^(?:Buttons|Botones):|^\*(?:For the screen|Para la pantalla):/;

const INLINE =
  /`([^`]+)`|\*\*(.+?)\*\*|(?<![\w*])([*_])(?=\S)(.+?)(?<=\S)\3(?![\w*])|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s()]*[^\s().,;:])|([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;

/** Splits a line into plain, bold, italic and linked pieces. */
export function words(text, style = {}, where = '') {
  const pieces = [];
  const add = (piece, more = {}) => piece && pieces.push({ text: piece, ...style, ...more });
  let from = 0;
  for (const found of text.matchAll(INLINE)) {
    const [all, code, bold, , italic, label, to, web, mail] = found;
    add(text.slice(from, found.index));
    from = found.index + all.length;
    if (code) add(code);
    else if (bold) pieces.push(...words(bold, { ...style, bold: true }, where));
    else if (italic) pieces.push(...words(italic, { ...style, italic: true }, where));
    else if (web) add(web, { link: web });
    else if (mail) add(mail, { link: `mailto:${mail}` });
    else pieces.push(...words(label, { ...style, ...goal(to, where) }, where));
  }
  add(text.slice(from));
  return pieces;
}

function goal(to, where) {
  if (!to.endsWith('.md')) return { link: to };
  const document = to.replace(/^.*\//, '').slice(0, -3);
  if (DOCUMENTS.includes(document)) return { document };
  if (document === 'delete-your-account') return {};
  throw new Error(`${where}: the link to ${to} leads nowhere`);
}

/** Headings, paragraphs, lists and tables. The same small part of Markdown that infra/pages.mjs understands. */
export function blocks(markdown, where = '') {
  const cells = (row) =>
    row
      .replace(/^\||\|$/g, '')
      .split('|')
      .map((cell) => words(cell.trim(), {}, where));
  return markdown
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const lines = block.split('\n');
      const heading = /^(#{1,3}) (.+)$/.exec(lines[0]);
      if (heading && lines.length === 1)
        return { kind: 'heading', level: heading[1].length, words: words(heading[2], {}, where) };
      if (lines[0].startsWith('|')) {
        const [head, , ...rows] = lines;
        const top = cells(head);
        return { kind: 'table', head: top.some((cell) => cell.length) ? top : [], rows: rows.map(cells) };
      }
      const item = /^(?:- |\d+\. )/;
      if (item.test(lines[0])) {
        const items = [];
        for (const line of lines) {
          if (item.test(line)) items.push(line.replace(item, ''));
          else if (/^\s/.test(line)) items[items.length - 1] += ` ${line.trim()}`;
          else throw new Error(`${where}: leave an empty line before "${line}"`);
        }
        const boxes = items.every((text) => text.startsWith('[ ] '));
        const style = boxes ? 'boxes' : lines[0].startsWith('- ') ? 'points' : 'numbers';
        return { kind: 'list', style, items: items.map((text) => words(text.replace(/^\[ \] /, ''), {}, where)) };
      }
      if (/^(#|```|> |!\[|\s)/.test(lines[0]))
        throw new Error(`${where}: tools/legal-texts.mjs cannot show "${lines[0]}"`);
      return { kind: 'text', words: words(lines.join(' '), {}, where) };
    });
}

/** The part between "## Text 2" and the next text, for the screen "Add a child". */
function screenPart(body) {
  const parts = body.split(/^(?=## )/m);
  const part = parts.find((text) => SCREEN_PART.test(text));
  if (!part) throw new Error('parental-consent: the part "Text 2" for the screen is missing');
  return part
    .split(/\n{2,}/)
    .slice(1)
    .filter((block) => !NOTE_FOR_US.test(block.trim()))
    .join('\n\n');
}

/** Reads one file: its header, whether a lawyer has approved it, values that are missing, and its blocks. */
export function document(source, name, values, where = name) {
  const [, head, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source) ?? [];
  if (!body) throw new Error(`${where}: the header is missing`);
  const about = Object.fromEntries(head.split('\n').map((line) => line.split(/:\s+/, 2)));
  if (about.document !== name || !/^\d{4}-\d{2}-\d{2}$/.test(about.version ?? ''))
    throw new Error(`${where}: "document" or "version" in the header is wrong`);
  const missing = new Set();
  const own = (name === 'parental-consent' ? screenPart(body) : body)
    .replace(/ · \[(?:Español|English)\]\([^)]*\)/, '') // the app shows its own language
    .replace(/\({{WEBSITE}}(?:\/es)?\/privacy\)/g, '(privacy-notice.md)');
  const text = own.replace(/{{([A-Z_]+)}}/g, (_, key) => {
    if (values[key] && !/example\.(com|org)/.test(values[key])) return values[key];
    missing.add(key);
    return values[key] || `[${key.toLowerCase().replaceAll('_', ' ')}]`;
  });
  const approved = /^(APPROVED|APROBADO)/i.test(about.status ?? '');
  return {
    text: { version: about.version, draft: !approved || missing.size > 0, blocks: blocks(text, where) },
    approved,
    missing: [...missing],
  };
}

export function library(folder, values) {
  const problems = [];
  const missing = new Set();
  const texts = Object.fromEntries(
    LANGUAGES.map((language) => [
      language,
      Object.fromEntries(
        DOCUMENTS.map((name) => {
          const where = `docs/legal/${language}/${name}.md`;
          const one = document(readFileSync(`${folder}/${language}/${name}.md`, 'utf8'), name, values, where);
          if (!one.approved) problems.push(`${where} is a draft. After the approval of the lawyer: "status: APPROVED"`);
          for (const key of one.missing) missing.add(key);
          return [name, one.text];
        }),
      ),
    ]),
  );
  for (const key of [...missing].sort()) problems.push(`${key} is empty or still an example`);
  return { texts, problems };
}

const path = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
const operatorFile = () =>
  existsSync(path('infra/operator.env')) ? readFileSync(path('infra/operator.env'), 'utf8') : '';

/** Half an address looks like a whole one: without quotes, everything behind a # is a comment. */
export const cutOff = (file) =>
  [...file.matchAll(/^([A-Z_]+)=[^"'`\n]*#/gm)].map(
    ([, name]) => `${name} in infra/operator.env needs quotes, everything behind the # is lost without them`,
  );

/** Values of the operator: brand.json, then infra/operator.env, then the environment. */
export function operator() {
  const brand = JSON.parse(readFileSync(path('brand.json'), 'utf8'));
  const values = {
    WEBSITE: brand.website,
    SUPPORT_EMAIL: brand.supportEmail,
    SOURCE_CODE_URL: brand.repository,
    ...Object.fromEntries(Object.entries(parseEnv(operatorFile())).filter(([, value]) => value)),
  };
  for (const [key, value] of Object.entries(process.env))
    if (/^LEGAL_[A-Z_]+$/.test(key) && value) values[key.slice('LEGAL_'.length)] = value;
  return { DELETION_URL: `${values.WEBSITE}/delete-account`, ...values };
}

/** The file keeps its time when no word has changed: a new time makes the browser tests build the whole app again. */
export function write() {
  const { texts, problems } = library(path('docs/legal'), operator());
  problems.push(...cutOff(operatorFile()));
  const file = path('apps/mobile/src/generated/legal.ts');
  const source = `/** Written by tools/legal-texts.mjs from docs/legal, never by hand: \`npm run legal\`. */\nimport type { LegalLibrary } from '../contracts/legal.ts';\n\nexport const LEGAL: LegalLibrary = ${JSON.stringify(texts, null, 1)};\n`;
  if (existsSync(file) && readFileSync(file, 'utf8') === source) return problems;
  mkdirSync(path('apps/mobile/src/generated'), { recursive: true });
  writeFileSync(file, source);
  return problems;
}

if (isStarted(import.meta.url)) {
  const release = process.argv.includes('--release');
  const problems = write();
  if (release && problems.length) {
    console.error(`These texts are not ready for a store:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    process.exit(1);
  }
  const drafts = problems.filter((p) => p.includes('is a draft')).length;
  console.log(
    `Legal texts for the app: ${DOCUMENTS.length} documents, ${LANGUAGES.length} languages, ${drafts} drafts.`,
  );
}
