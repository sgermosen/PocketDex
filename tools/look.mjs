/**
 * Runs browser tests on a machine of GitHub and brings results and pictures back, for a computer that is busy or has no browser:
 *   npm run look -- album                         all tests in e2e/album.spec.ts
 *   npm run look -- album shop -g "new|empty"     only tests with these words in their title, here in two files
 *   npm run look -- phone -g "garden|title"       scenes and screens of the real Android app on an emulator (tools/parade.mjs), twelve minutes
 *   npm run look -- iphone -g "garden|title"      the same in the real iPhone app, in a simulator (tools/parade-iphone.mjs). A Mac is waited for longer
 *   npm run look -- finger                        touches and steps play the first day in the Android app as it is installed (tools/finger)
 *   --trailer "A: b"                              a line at the end of the message, as in tools/save.mjs
 * GitHub sees only what is pushed, so this saves first. The message of that commit carries the wish, .github/workflows/look.yml reads it.
 * The pictures land where a run on this computer puts them: .shots/<file>/<name>.<language>.png
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, normalize, relative } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { save } from './save.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SHOTS = '.shots';
/** Longer than any single file of tests needs, with the wait for a free machine. All scenes of a phone take longer, and a Mac is rarely free at once. */
const MINUTES = { tests: 40, phones: 90 };

const WISH = /^Look ([\w-]{1,40}): ([a-z0-9][a-z0-9-]*(?: [a-z0-9][a-z0-9-]*)*)(?: \| (.{1,400}))?$/gm;
/** The line in the message of a commit that asks for a run. */
export const wish = ({ name, files, titles }) => `Look ${name}: ${files}${titles ? ` | ${titles}` : ''}`;
/** No files of tests: these go to machines with an emulator or a simulator. */
export const PHONES = {
  phone: 'tools/parade.mjs',
  finger: 'tools/finger/command.ts',
  iphone: 'tools/parade-iphone.mjs',
};
/** The kind of machine: its job in look.yml, and what it can be asked for. */
const MACHINES = { phone: ['phone', 'finger'], iphone: ['iphone'] };
export const wishesIn = (message) =>
  [...message.matchAll(WISH)].map(([, name, files, titles = '']) => ({ name, files, titles }));

/** A picture as lines of text, because a log is all that can be read without an account at the storage of GitHub. */
export const asText = (name, bytes) =>
  [`PICTURE ${name}`, ...(bytes.toString('base64').match(/.{1,4000}/g) ?? []).map((part) => `P|${part}`)].join('\n');

/** An emulator talks to itself in between, about every fence that it waits for. */
const NOISE = /^(INFO|WARNING|ERROR|USER_\w+) +\| |third_party\/SwiftShader/;

/** What a log tells: what the tests said, and the pictures by their name. GitHub writes the time in front of every line. */
export function readLog(log) {
  const said = [];
  const pictures = new Map();
  let inside = false;
  let picture = '';
  for (const raw of log.split(/\r?\n/)) {
    const line = stripVTControlCharacters(raw.replace(/^\uFEFF?\d{4}-\d\d-\d\dT[\d:.]+Z /, ''));
    if (line === 'LOOK BEGINS') inside = true;
    else if (line === 'LOOK ENDS') inside = false;
    else if (inside) {
      if (!NOISE.test(line)) said.push(line);
    } else if (line.startsWith('PICTURE ')) {
      picture = normalize(line.slice(8));
      if (!picture.startsWith('..')) pictures.set(picture, '');
    } else if (line.startsWith('P|') && pictures.has(picture))
      pictures.set(picture, pictures.get(picture) + line.slice(2));
  }
  return {
    said: said.join('\n').trim(),
    pictures: new Map([...pictures].map(([name, text]) => [name, Buffer.from(text, 'base64')])),
  };
}

/** On the machine of GitHub: the tests, then every picture that they have made, and what a phone has written into its log. */
function here(command, args) {
  console.log('LOOK BEGINS');
  const { status } = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit' });
  console.log('LOOK ENDS');
  const folder = join(ROOT, SHOTS);
  // a test may have nothing to show
  mkdirSync(folder, { recursive: true });
  const all = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((name) => /\.(png|txt)$/.test(name));
  for (const name of all.sort()) console.log(asText(name, readFileSync(join(folder, name))));
  return status ?? 1;
}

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

/** Waits until the job with this name is ready. */
async function job(name, since, minutes) {
  const { branch } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).config;
  const end = Date.now() + minutes * 60_000;
  const others = new Set();
  let id = 0;
  while (Date.now() < end) {
    await sleep(12_000);
    try {
      if (!id) {
        const { workflow_runs } = JSON.parse(
          gh(`actions/workflows/look.yml/runs?branch=${encodeURIComponent(branch)}&per_page=30`),
        );
        for (const run of workflow_runs) {
          if (others.has(run.id) || Date.parse(run.created_at) < since - 60_000) continue;
          const { jobs } = JSON.parse(gh(`actions/runs/${run.id}/jobs?per_page=100`));
          id = jobs.find((found) => found.name === `Look ${name}`)?.id ?? 0;
          if (id) break;
          if (run.status === 'completed') others.add(run.id);
        }
      }
      const found = id ? JSON.parse(gh(`actions/jobs/${id}`)) : null;
      if (found?.status === 'completed') return found;
    } catch {
      // GitHub does not answer every time
    }
  }
  throw new Error(`No answer from GitHub in ${minutes} minutes.`);
}

async function look({ files, titles }, trailers) {
  const kind = process.env.LOOK_ON === 'arm' && !PHONES[files] ? 'arm-' : '';
  const name = `${kind}${files.split(' ')[0].slice(0, 20)}-${Date.now().toString(36)}`;
  await send(wish({ name, files, titles }), trailers);
  const start = Date.now();
  console.log(`On its way to GitHub: ${name}`);
  const { id, conclusion, html_url } = await job(name, start, PHONES[files] ? MINUTES.phones : MINUTES.tests);
  const { said, pictures } = readLog(gh(`actions/jobs/${id}/logs`));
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
  return conclusion === 'success' ? 0 : 1;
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
  if (args[0] === '--wishes') {
    const all = JSON.parse(process.env.MESSAGES ?? '[]').flatMap(wishesIn);
    console.log(`wishes=${JSON.stringify(all.filter(({ files }) => !PHONES[files]))}`);
    for (const [machine, words] of Object.entries(MACHINES))
      console.log(`${machine}s=${JSON.stringify(all.filter(({ files }) => words.includes(files)))}`);
  } else if (args[0] === '--here')
    process.exitCode = here('npm', [
      'run',
      '-s',
      'e2e',
      '--',
      ...args[1].split(' '),
      ...(args[2] ? ['-g', args[2]] : []),
    ]);
  else if (PHONES[args[0]?.slice(2)])
    process.exitCode = here('npx', ['tsx', PHONES[args[0].slice(2)], '--play', args[1]]);
  else if (wishesIn(wish(wanted)).length)
    process.exitCode = await look(wanted, after('--trailer')).catch((problem) => {
      console.error(problem.message);
      // 1 says that a test is red, this one that nobody has tested anything
      return 3;
    });
  else {
    console.error(
      'npm run look -- <files in e2e without .spec.ts, or phone, finger, iphone> [-g "words in the title"]',
    );
    process.exitCode = 2;
  }
}
