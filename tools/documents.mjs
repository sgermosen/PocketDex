/**
 * Finds what our documents promise and the repository does not have: links and their headings, `npm run` commands, and
 * paths in backticks. `npm test` does the same.
 *   node tools/documents.mjs      looks at every document and says what is wrong, with file and line
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path/posix';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gitIn } from './git.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

/** `src/x.ts` may be in any package. Only what begins at the root says exactly which file is meant. */
const FROM_THE_ROOT = /^(?:apps|packages|docs|infra|tools|tasks|e2e|\.github)\//;
/** Stands for many files, or for a word that somebody fills in later: `docs/guides/*.md`, `<globe>.ts`, {{WEBSITE}}. */
const PLACEHOLDER = /[*<{…]/;
/** A task may bring a new command or file. A page of the journal tells what was true on its day. */
const TASK_OR_PAGE = /^tasks\/T-|^docs\/journal\/\d/;

const FENCE = /^\s*(`{3,}|~{3,})/;
const CODE = /(?<!`)(`+)(?!`)((?:(?!\n\s*\n)[^])+?)(?<!`)\1(?!`)/g;
const LINK = /\]\(\s*<?([^)\s>]+)|^\[[^\]]+\]:\s+<?([^\s>]+)/gm;
const COMMAND = /\bnpm run\s([^\n`|;&]*)/g;

/** Empties a part without moving what comes after it: the numbers of the lines stay right. */
const blank = (text) => text.replace(/[^\n]/g, ' ');

function withoutFences(text) {
  let open = '';
  return text
    .split('\n')
    .map((line) => {
      const mark = FENCE.exec(line)?.[1] ?? '';
      if (open) {
        if (mark.startsWith(open)) open = '';
        return '';
      }
      open = mark;
      return open ? '' : line;
    })
    .join('\n');
}

/** The name that GitHub gives to a heading. */
const nameOf = (heading) =>
  heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{Nd}\p{Pc} -]/gu, '')
    .replaceAll(' ', '-');

/** Everything in a document that a link can point to. */
function goals(text) {
  const names = new Set([...text.matchAll(/<a (?:id|name)="([^"]+)"/g)].map(([, id]) => id));
  for (const [, heading] of withoutFences(text).matchAll(/^#{1,6} (.+)$/gm)) {
    const name = nameOf(heading);
    let own = name;
    for (let n = 1; names.has(own); n++) own = `${name}-${n}`;
    names.add(own);
  }
  return names;
}

/** What stands behind `npm run`: the name of the script, and the package when one is named. */
function commandOf(words) {
  let name;
  let place;
  for (let i = 0; i < words.length && words[i] !== '--' && words[i] !== '#'; i++) {
    const [option, value] = words[i].split('=');
    if (option === '-w' || option === '--workspace') place = value ?? words[++i];
    else if (!option.startsWith('-')) name ??= words[i].replace(/[.,:!?)]+$/, '');
  }
  return { name, place };
}

/** Keeps every answer: a document is read once, however many links lead to it. */
function once(ask) {
  const answers = new Map();
  return (question) => {
    if (!answers.has(question)) answers.set(question, ask(question));
    return answers.get(question);
  };
}

/**
 * files: the documents, seen from the root. read(file), exists(path): their text, and whether something is there.
 * ignored(paths): those of them that git ignores, such as settings and built things. They are missing in a fresh copy.
 * scripts: the names of the scripts of the root (''), and of each package by its name and by its folder.
 */
export function documentProblems({ files, read, exists, ignored, scripts }) {
  const textOf = once(read);
  const goalsOf = once((file) => goals(textOf(file)));
  const found = [];

  for (const file of files) {
    const text = textOf(file);
    const visible = withoutFences(text);
    const prose = visible.replace(CODE, blank);
    const bad = (at, message, path) =>
      found.push({ file, line: text.slice(0, at).split('\n').length, message, path });

    for (const { index, 1: inline, 2: below } of prose.matchAll(LINK)) {
      const link = inline ?? below;
      if (/^[a-z][a-z\d+.-]*:/i.test(link) || PLACEHOLDER.test(link)) continue;
      const [to, goal] = link.split('#');
      const path = to ? join(to.startsWith('/') ? '' : dirname(file), decodeURI(to)) : file;
      if (!exists(path)) bad(index, `the link to "${to}" leads nowhere`);
      else if (goal && path.endsWith('.md') && !goalsOf(path).has(goal)) bad(index, `"${path}" has no heading "#${goal}"`);
    }
    if (TASK_OR_PAGE.test(file)) continue;

    const home = file.split('/').slice(0, 2).join('/');
    for (const { index, 1: words } of text.matchAll(COMMAND)) {
      const { name, place = '' } = commandOf(words.trim().split(/\s+/));
      if (!name || PLACEHOLDER.test(name)) continue;
      if (!scripts[place]) bad(index, `there is no package "${place}"`);
      else if (![...scripts[place], ...(place ? [] : (scripts[home] ?? []))].includes(name))
        bad(index, `there is no script "${name}"${place && ` in ${place}`}`);
    }

    for (const { index, 2: code } of visible.matchAll(CODE)) {
      for (const { index: at, 0: word } of code.matchAll(/\S+/g)) {
        const path = word.replace(/[.,:;)]+$/, '').replace(/:\d+(?:-\d+)?$/, '');
        if (FROM_THE_ROOT.test(path) && !PLACEHOLDER.test(path) && !exists(path))
          bad(index + at, `there is no "${path}"`, path.replace(/\/$/, ''));
      }
    }
  }

  const fine = new Set(ignored(found.filter(({ path }) => path).map(({ path }) => path)));
  return found
    .filter(({ path }) => !path || !fine.has(path))
    .sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
    .map(({ file, line, message }) => `${file}:${line} ${message}`);
}

/** This repository, as `documentProblems` wants to know it. */
export function repository(root = ROOT) {
  const git = gitIn(root);
  const exists = (path) => existsSync(join(root, path));
  const read = (path) => readFileSync(join(root, path), 'utf8');
  // also what is new: whoever writes a document hears about a mistake before it is pushed
  const files = git('ls-files', '--cached', '--others', '--exclude-standard', '*.md', '*package.json')
    .split('\n')
    .filter(exists);

  const scripts = {};
  for (const file of files.filter((path) => path.endsWith('package.json'))) {
    const { name, scripts: own = {} } = JSON.parse(read(file));
    const folder = dirname(file);
    scripts[folder === '.' ? '' : folder] = Object.keys(own);
    if (folder !== '.') scripts[name] = Object.keys(own);
  }

  function ignored(paths) {
    if (!paths.length) return [];
    try {
      // a folder that is not there is only recognised with a stroke at its end
      const named = git('check-ignore', '--', ...paths.flatMap((path) => [path, `${path}/`]));
      return named.split('\n').map((path) => path.replace(/\/$/, ''));
    } catch {
      return []; // this is how git says "none of them"
    }
  }
  return { files: files.filter((path) => path.endsWith('.md')), read, exists, ignored, scripts };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = repository();
  const problems = documentProblems(all);
  for (const problem of problems) console.log(problem);
  console.log(`${all.files.length} documents, ${problems.length} problems`);
  process.exit(problems.length ? 1 : 0);
}
