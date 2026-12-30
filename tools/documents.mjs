/**
 * Finds what our documents promise and the repository does not have: links and their headings, `npm run` commands, and
 * paths in backticks. And commands that would fetch the program of a stranger. `npm test` does the same.
 *   node tools/documents.mjs      looks at every document and says what is wrong, with file and line
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path/posix';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gitIn } from './git.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

/** `src/x.ts` may be in any package. Only what begins at the root says exactly which file is meant. */
const FROM_THE_ROOT = /^(?:apps|packages|docs|infra|tools|tasks|e2e|\.github)\//;
/** Stands for many files, or for a word that somebody fills in: `docs/guides/*.md`, `<globe>.ts`, {{WEBSITE}}. */
const PLACEHOLDER = /[*<{…]/;
/** A task may bring a new command or file. A page of the journal tells what was true on its day. */
const TASK_OR_PAGE = /^tasks\/T-|^docs\/journal\/\d/;

const FENCE = /^\s*(`{3,}|~{3,})/;
/** Between backticks, also over the end of a line, but never over an empty one. */
const CODE = /(?<!`)(`+)(?!`)((?:(?!\n\s*\n)[\s\S])+?)(?<!`)\1(?!`)/g;
const LINK = /\]\(\s*([^)\s]+)|^\[[^\]]+\]:\s+(\S+)/gm;
/** The words behind it are only looked at, not taken: the same line may hold another command. */
const COMMAND = /\bnpm run\s(?=([^\n`|;&]*))/g;
/** Before `npm ci`, npx asks the internet for a package with this name, and under these two lives somebody else. Behind them: what we mean. */
const STRANGERS = { biome: 'npx @biomejs/biome', tsc: 'npm run typecheck' };
const FETCHED = /\bnpx (?:-\S+ )*(biome|tsc)\b/g;
/** What may stand behind a name: the end of a sentence, of a bracket, of a quotation or of a folder. */
const BEHIND = /[.,:;!?)"'/]+$/;

/** Empties a part without moving what comes after it, so that the numbers of the lines stay right. */
const blank = (text) => text.replace(/[^\n]/g, ' ');

function withoutFences(text) {
  let open = '';
  const lines = text.split('\n').map((line) => {
    const mark = FENCE.exec(line)?.[1] ?? '';
    if (!open) {
      open = mark;
      return mark ? blank(line) : line;
    }
    if (mark.startsWith(open)) open = '';
    return blank(line);
  });
  return lines.join('\n');
}

/** Whoever copies a link from the browser gets %C3%A9 for é. */
const readable = (link) => link.replace(/(?:%[\da-f]{2})+/gi, decodeURI);

const linksIn = (visible) =>
  [...visible.replace(CODE, blank).matchAll(LINK)]
    .map(({ index, 1: inside, 2: below }) => ({ at: index, link: readable(inside ?? below) }))
    .filter(({ link }) => !/^[a-z][\w+.-]*:/i.test(link) && !PLACEHOLDER.test(link));

/** The file or folder that a link means, seen from the root. */
const targetOf = (file, to) => (to.startsWith('/') ? to.slice(1) : join(dirname(file), to)).replace(/\/$/, '');

/** The name that GitHub gives to a heading. */
const nameOf = (heading) =>
  heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{Nd}\p{Pc} -]/gu, '')
    .replaceAll(' ', '-');

/** Every place in a document that a link can name. */
function placesIn(text) {
  const visible = withoutFences(text);
  const names = new Set();
  for (const [, heading] of visible.matchAll(/^#{1,6} (.+)$/gm)) {
    const name = nameOf(heading);
    let own = name;
    for (let n = 1; names.has(own); n++) own = `${name}-${n}`;
    names.add(own);
  }
  for (const [, id] of visible.matchAll(/<a id="([^"]+)"/g)) names.add(id);
  return names;
}

/** What stands behind `npm run`: the name of a script, and its package when one is named. */
function commandOf(words) {
  let name = '';
  let owner = '';
  for (let i = 0; i < words.length && words[i] !== '--' && words[i] !== '#'; i++) {
    const [option, value] = words[i].split('=');
    if (option === '-w' || option === '--workspace') owner = value ?? words[++i];
    else if (!option.startsWith('-')) name ||= words[i].replace(BEHIND, '');
  }
  return { name, owner };
}

const commandsIn = (text) =>
  [...text.matchAll(COMMAND)]
    .map(({ index, 1: words }) => ({ at: index, ...commandOf(words.trim().split(/\s+/)) }))
    .filter(({ name }) => name && !PLACEHOLDER.test(name));

const pathsIn = (visible) =>
  [...visible.matchAll(CODE)].flatMap(({ index, 1: mark, 2: code }) =>
    [...code.matchAll(/\S+/g)]
      .filter(([word]) => FROM_THE_ROOT.test(word) && !PLACEHOLDER.test(word))
      .map(({ index: at, 0: word }) => ({
        at: index + mark.length + at,
        path: word.replace(/[:#].*$/, '').replace(BEHIND, ''),
      })),
  );

/** Keeps every answer: a document is read once, however many links lead to it. */
function once(ask) {
  const answers = new Map();
  return (question) => {
    if (!answers.has(question)) answers.set(question, ask(question));
    return answers.get(question);
  };
}

/**
 * files: the documents, seen from the root. read(file) and exists(path): their text, and whether something is there.
 * ignored(paths): those that git ignores, such as settings and built things. A fresh copy does not have them.
 * scripts: the names of all scripts of the root (''), and of every package under its name and under its folder.
 */
export function documentProblems({ files, read, exists, ignored, scripts }) {
  const textOf = once(read);
  const placesOf = once((file) => placesIn(textOf(file)));
  const found = [];

  for (const file of files) {
    const text = textOf(file);
    const visible = withoutFences(text);
    const bad = (at, message, path) => found.push({ file, line: text.slice(0, at).split('\n').length, message, path });

    for (const { at, link } of linksIn(visible)) {
      const [to, place] = link.split('#');
      const path = to ? targetOf(file, to) : file;
      if (!exists(path)) bad(at, `the link to "${to}" leads nowhere`);
      else if (place && path.endsWith('.md') && !placesOf(path).has(place))
        bad(at, `${path} has no heading "#${place}"`);
    }
    for (const { index, 1: name } of text.matchAll(FETCHED))
      bad(index, `"npx ${name}" fetches the program of a stranger when nothing is installed: ${STRANGERS[name]}`);
    if (TASK_OR_PAGE.test(file)) continue;

    const folder = file.split('/').slice(0, 2).join('/');
    for (const { at, name, owner } of commandsIn(text)) {
      const owners = owner ? [owner] : ['', folder];
      if (owner && !scripts[owner]) bad(at, `there is no package "${owner}"`);
      else if (!owners.some((one) => scripts[one]?.includes(name)))
        bad(at, `there is no script "${name}"${owner && ` in ${owner}`}`);
    }
    for (const { at, path } of pathsIn(visible)) if (!exists(path)) bad(at, `there is no "${path}"`, path);
  }

  const fine = new Set(ignored(found.flatMap(({ path }) => path ?? [])));
  return found
    .filter(({ path }) => !fine.has(path))
    .sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
    .map(({ file, line, message }) => `${file}:${line} ${message}`);
}

/**
 * This repository, in the form that `documentProblems` asks for. Git says what is there, not the disk: a link to
 * something that is only built on this machine leads nowhere for everybody else.
 */
export function repository(root = ROOT) {
  const git = gitIn(root);
  const read = (path) => readFileSync(join(root, path), 'utf8');
  // with the new ones: whoever writes a document hears about a mistake before it is pushed
  const files = git('ls-files', '--cached', '--others', '--exclude-standard')
    .split('\n')
    .filter((path) => existsSync(join(root, path)));
  // this folder is empty while nobody is in the middle of something, and git has no empty folders
  const there = new Set(['.', 'tasks/unfinished']);
  for (const file of files) for (let path = file; path !== '.'; path = dirname(path)) there.add(path);

  const scripts = Object.fromEntries(
    files
      .filter((path) => path.endsWith('package.json'))
      .flatMap((file) => {
        const { name, scripts: own = {} } = JSON.parse(read(file));
        const folder = dirname(file);
        return (folder === '.' ? [''] : [name, folder]).map((owner) => [owner, Object.keys(own)]);
      }),
  );

  function ignored(paths) {
    if (!paths.length) return [];
    try {
      // git recognises an ignored folder that is not there only with a slash at its end
      const answer = git('check-ignore', '--', ...paths.flatMap((path) => [path, `${path}/`]));
      return answer.split('\n').map((path) => path.replace(/\/$/, ''));
    } catch {
      return []; // this is how git says "none of them"
    }
  }
  const documents = files.filter((path) => path.endsWith('.md'));
  return { files: documents, read, exists: (path) => there.has(path), ignored, scripts };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = repository();
  const problems = documentProblems(all);
  for (const problem of problems) console.log(problem);
  console.log(`${all.files.length} documents, ${problems.length} problems`);
  process.exit(problems.length ? 1 : 0);
}
