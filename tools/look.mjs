/**
 * Runs browser tests on a machine of GitHub and brings results and pictures back, for a computer that is busy or has no browser:
 *   npm run look -- album                         all tests in e2e/album.spec.ts
 *   npm run look -- album shop -g "new|empty"     only tests with these words in their title, here in two files
 *   npm run look -- phone -g "garden|title"       scenes and screens of the real Android app on an emulator (tools/parade.mjs), twelve minutes
 *   npm run look -- iphone -g "garden|title"      the same in the real iPhone app, in a simulator (tools/parade-iphone.mjs). A Mac is waited for longer
 *   npm run look -- phone -g "large letters: settings"    on a phone whose owner has chosen the largest letters of the system
 *   npm run look -- phone -g "without 3D: place-map|game" what Skia draws. With the driver that the 3D picture needs, an emulator cannot show it
 *   npm run look -- phone -g "unfold: globe-calm" at the end the phone opens, gets larger letters and folds again, with a picture after each
 *   npm run look -- finger                        touches and steps play the first day in the Android app as it is installed (tools/finger)
 *   npm run look -- --answer web-album-mb1xenn    the answer to an earlier look, whose program was stopped before the machine was ready
 *   --trailer "A: b"                              a line at the end of the message, as in tools/save.mjs
 * GitHub sees only what is pushed, so this saves first. The message of that commit carries the wish, .github/workflows/look.yml reads it.
 * The pictures land where a run on this computer puts them: .shots/<file>/<name>.<language>.png
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, normalize, relative } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { save } from './save.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SHOTS = '.shots';
/** Longer than any machine is allowed to work on it, counted from the moment when it begins. */
const MINUTES = 160;
/** On a bad day GitHub has no machine for a long time. */
const QUEUE_MINUTES = 180;

const WISH = /^Look ([\w-]{1,40}): ([a-z0-9][a-z0-9-]*(?: [a-z0-9][a-z0-9-]*)*)(?: \| (.{1,400}))?$/gm;
/** The line in the message of a commit that asks for a run. */
export const wish = ({ name, files, titles }) => `Look ${name}: ${files}${titles ? ` | ${titles}` : ''}`;
/** No files of tests: these go to machines with an emulator or a simulator. */
export const PHONES = {
  phone: 'tools/parade.mjs',
  finger: 'tools/finger/command.ts',
  iphone: 'tools/parade-iphone.mjs',
};
export const wishesIn = (message) =>
  [...message.matchAll(WISH)].map(([, name, files, titles = '']) => ({ name, files, titles }));

const PHONE_WITH = /^(large letters|without 3D|unfold(?: in one window)?): */;
/**
 * What one phone shows when several people have asked for it in one push: everything that any of them wants to see. Its letters are large, or its
 * 3D picture is gone, only when all of them want that, because it is one phone for everybody.
 */
export function onePhone(wishes) {
  const ways = wishes.map((one) => one.titles.match(PHONE_WITH)?.[1] ?? '');
  const titles = wishes.map((one) => one.titles.replace(PHONE_WITH, ''));
  const way = ways.every((one) => one === ways[0]) ? (ways[0] ?? '') : '';
  return {
    titles: titles.includes('') ? '' : titles.join('|'),
    way,
    waits: wishes.filter((_, i) => ways[i] !== way).map((one) => one.name),
  };
}

/** A picture as lines of text, because a log is all that can be read without an account at the storage of GitHub. */
export const asText = (name, bytes) =>
  [`PICTURE ${name}`, ...(bytes.toString('base64').match(/.{1,4000}/g) ?? []).map((part) => `P|${part}`)].join('\n');

/** An emulator talks to itself in between, about every fence that it waits for. */
const NOISE = /^(INFO|WARNING|ERROR|USER_\w+) +\| |third_party\/SwiftShader/;

/**
 * What a log tells: what the tests said, how they ended, and the pictures by their name. GitHub writes the time in front of every line.
 * One machine may have played several wishes, one after the other: only the one with this name counts.
 */
export function readLog(log, name = '') {
  const said = [];
  const pictures = new Map();
  let status;
  let mine = true;
  let inside = false;
  let picture = '';
  for (const raw of log.split(/\r?\n/)) {
    const line = stripVTControlCharacters(raw.replace(/^\uFEFF?\d{4}-\d\d-\d\dT[\d:.]+Z /, ''));
    const [, sign, word] = /^LOOK (BEGINS|ENDS)(?: (\S+))?$/.exec(line) ?? [];
    if (sign === 'BEGINS') {
      mine = !word || !name || word === name;
      inside = true;
    } else if (sign) {
      inside = false;
      if (mine && word) status = Number(word);
    } else if (!mine) {
      // somebody else asked for this
    } else if (inside) {
      if (!NOISE.test(line)) said.push(line);
    } else if (line.startsWith('PICTURE ')) {
      picture = normalize(line.slice(8));
      if (!picture.startsWith('..')) pictures.set(picture, '');
    } else if (line.startsWith('P|') && pictures.has(picture))
      pictures.set(picture, pictures.get(picture) + line.slice(2));
  }
  return {
    status,
    said: said.join('\n').trim(),
    pictures: new Map([...pictures].map(([name, text]) => [name, Buffer.from(text, 'base64')])),
  };
}

/** On the machine of GitHub: the tests, then every picture that they have made, and what a phone has written into its log. */
function here(command, args, name = '') {
  const start = Date.now();
  console.log(`LOOK BEGINS ${name}`.trim());
  const status = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit' }).status ?? 1;
  console.log(name ? `LOOK ENDS ${status}` : 'LOOK ENDS');
  const folder = join(ROOT, SHOTS);
  // a test may have nothing to show
  mkdirSync(folder, { recursive: true });
  const all = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((path) => /\.(png|txt)$/.test(path));
  for (const path of all.sort())
    if (statSync(join(folder, path)).mtimeMs >= start) console.log(asText(path, readFileSync(join(folder, path))));
  return status;
}
const play = ({ files, titles, name }) =>
  here('npm', ['run', '-s', 'e2e', '--', ...files.split(' '), ...(titles ? ['-g', titles] : [])], name);

const NOBODY_CAME = 'GitHub had no free machine of this kind.';
/** GitHub gives up after a quarter of an hour. Mostly it is a Mac that is missing: there are few of them. */
export const nobodyCame = (annotations) => annotations.some(({ message }) => /not acquired by Runner/i.test(message));

const repository = () =>
  JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).repository.url.match(/([^/]+\/[^/]+?)(?:\.git)?$/)[1];
const gh = (path) =>
  execFileSync('gh', ['api', `repos/${repository()}/${path}`], {
    encoding: 'utf8',
    maxBuffer: 1e9,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

/** Pushes the wish together with everything that is new here. */
async function send(line, trailers) {
  const notes = mkdtempSync(join(tmpdir(), 'look-'));
  writeFileSync(join(notes, 'look.md'), `${line}\n`);
  try {
    for (let attempt = 1; ; attempt++) {
      try {
        const saved = await save({ notes, trailers });
        if (readdirSync(notes).length)
          throw new Error('Nothing is new since the last save, so no commit can carry the wish.');
        if (saved.unfinished.length)
          console.log(`Not in it, because of errors in their types: ${saved.unfinished.join(', ')}`);
        return;
      } catch (problem) {
        // the wish is in a commit already when only the way to GitHub was closed: the next save takes both along
        if (readdirSync(notes).length || attempt === 5) throw problem;
        await sleep(20_000);
      }
    }
  } finally {
    rmSync(notes, { recursive: true, force: true });
  }
}

const carries = (head, commit) =>
  spawnSync('git', ['merge-base', '--is-ancestor', commit, head], { cwd: ROOT }).status === 0;

/** Every later push carries this commit, too. The first one is the one from which GitHub has read the wish. */
function runOf({ commit, made }) {
  const { branch } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).config;
  let first;
  for (let page = 1; page <= 10; page++) {
    const { workflow_runs } = JSON.parse(
      gh(`actions/workflows/look.yml/runs?branch=${encodeURIComponent(branch)}&per_page=50&page=${page}`),
    );
    const later = workflow_runs.filter((run) => Date.parse(run.created_at) > made - 60_000);
    for (const run of later) if (!(run.created_at > first?.created_at) && carries(run.head_sha, commit)) first = run;
    if (later.length < 50) break;
  }
  return first;
}

/** Waits until the machine that has this wish is ready. */
async function job(name) {
  const find = ['log', '-1', '--format=%H %ct', '--fixed-strings', `--grep=Look ${name}: `];
  const [commit, seconds] = execFileSync('git', find, { cwd: ROOT, encoding: 'utf8' }).trim().split(' ');
  if (!commit) throw new Error(`No commit here has asked for ${name}.`);
  const names = [`Look ${name}`, `Look ${name.split('-')[0]}`];
  let end = Date.now() + QUEUE_MINUTES * 60_000;
  let begun = false;
  let id = 0;
  let pause = 15_000;
  while (Date.now() < end) {
    await sleep(pause);
    // GitHub answers 15,000 questions an hour, and everybody who works here shares them
    pause = Math.min(pause * 1.3, 60_000);
    try {
      if (!id) {
        const run = runOf({ commit, made: seconds * 1000 });
        const { jobs } = run ? JSON.parse(gh(`actions/runs/${run.id}/jobs?per_page=100`)) : { jobs: [] };
        id = jobs.find((found) => names.includes(found.name))?.id ?? 0;
      }
      const found = id ? JSON.parse(gh(`actions/jobs/${id}`)) : null;
      if (found?.status === 'completed') return found;
      if (found?.status === 'in_progress' && !begun) {
        begun = true;
        end = Date.now() + MINUTES * 60_000;
      }
    } catch {
      // it does not answer every time, and nobody at all when the hour is used up
      pause = 120_000;
    }
  }
  throw new Error(begun ? `Not ready after ${MINUTES} minutes.` : 'GitHub has found no machine for it in three hours.');
}

async function look({ files, titles }, trailers, tries = 3) {
  // it begins with the kind of machine: GitHub can look for words in a message, but it cannot take one apart
  const kind = PHONES[files] ? '' : 'web-';
  const name = `${kind}${files.split(' ')[0].slice(0, 20)}-${Date.now().toString(36)}`;
  await send(wish({ name, files, titles }), trailers);
  console.log(`On its way to GitHub: ${name}\nIf this program is stopped too early: npm run look -- --answer ${name}`);
  try {
    return await answer(name);
  } catch (problem) {
    if (problem.message !== NOBODY_CAME || tries < 2) throw problem;
    console.log(`${problem.message} So it goes once more.`);
    return look({ files, titles }, trailers, tries - 1);
  }
}

/** Brings home what a machine has found out. */
async function answer(name) {
  const { id, conclusion, html_url } = await job(name);
  if (conclusion === 'cancelled' && nobodyCame(JSON.parse(gh(`check-runs/${id}/annotations`))))
    throw new Error(NOBODY_CAME);
  const { said, pictures, status } = readLog(gh(`actions/jobs/${id}/logs`), name);
  for (const [picture, bytes] of pictures) {
    const path = join(ROOT, SHOTS, picture);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
  }
  if (!said) throw new Error(`The run did not get as far as the tests: ${html_url}`);
  console.log(said);
  if (pictures.size)
    console.log(
      `Pictures:\n${[...pictures.keys()].map((one) => relative(process.cwd(), join(ROOT, SHOTS, one))).join('\n')}`,
    );
  return (status ?? (conclusion === 'success' ? 0 : 1)) ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const after = (flag) => args.flatMap((arg, i) => (arg === flag && args[i + 1] ? [args[i + 1]] : []));
  const end = args.findIndex((arg) => arg.startsWith('-'));
  const wanted = {
    name: 'try',
    files: args.slice(0, end < 0 ? undefined : end).join(' '),
    titles: after('-g')[0] ?? '',
  };
  const all = JSON.parse(process.env.MESSAGES ?? '[]').flatMap(wishesIn);
  const asked = (kind) => all.filter(({ name }) => name.startsWith(`${kind}-`));
  const kind = args[0]?.slice(2);
  if (args[0] === '--titles') {
    const { titles, way } = onePhone(asked(args[1]));
    // the app itself leaves its 3D picture out, so its bundle has to know (Backdrop.tsx), and its manifest whether its window survives everything
    console.log(/^without|window$/.test(way) ? `${way}: ${titles}` : titles);
  } else if (args[0] === '--here') process.exitCode = Math.max(...asked('web').map(play));
  else if (PHONES[kind]) {
    const { way, waits } = onePhone(asked(kind));
    process.exitCode = here('npx', ['tsx', PHONES[kind], '--play', args[1], ...(way ? [way] : [])]);
    if (waits.length) console.log(`Somebody wanted the usual phone in the same push, so ask once more: ${waits}`);
  } else if (args[0] === '--answer' || wishesIn(wish(wanted)).length)
    process.exitCode = await (args[0] === '--answer' ? answer(args[1]) : look(wanted, after('--trailer'))).catch(
      (problem) => {
        console.error(problem.message);
        // 1 says that a test is red, this one that nobody has tested anything
        return 3;
      },
    );
  else {
    console.error(
      'npm run look -- <files in e2e without .spec.ts, or phone, finger, iphone> [-g "words in the title"]',
    );
    process.exitCode = 2;
  }
}
