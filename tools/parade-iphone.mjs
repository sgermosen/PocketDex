/**
 * Pictures of every scene and screen from the real iPhone app, in a simulator and without building it again: what tools/parade.mjs does for Android.
 * Called by the job "iphone" of .github/workflows/look.yml (npm run look -- iphone -g "garden|encounter"), and by hand on a Mac with Xcode:
 *   node tools/parade-iphone.mjs --pack Mirabrilla.app "garden|encounter"    puts a new JavaScript bundle into a finished app and signs it again
 *   node tools/parade-iphone.mjs --play Mirabrilla.app                       installs it on a simulator and takes the pictures
 * What the app shows and in which order: apps/mobile/src/debug/parade.ts
 * The simulator draws on the processor: a 3D scene takes six to eleven minutes, so four of them fit into one look. Screens of paper take seconds
 * ("without 3D: ..." leaves the picture behind them out as well).
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { heard } from './parade.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SHOTS = join(ROOT, '.shots', 'iphone');
/** Three dots for every point are more than a log can carry. */
const HEIGHT = 1200;
const MINUTES = 40;

/** What nobody would see in a picture. A material that is unknown stays a grey sheet for ever (apps/mobile/src/stage/look/heard.ts). */
const TROUBLE =
  /Unknown Material Name|Stumble |Invariant|Unhandled|unable to|failed to|could not|error loading|Error:|\bexception\b/i;
/** The same complaint a hundred times is one line with a number, whatever addresses and times stand in it. */
export function complaints(log) {
  const count = new Map();
  for (const line of log.split(/\r?\n/)) {
    if (!TROUBLE.test(line)) continue;
    const said = line
      .replace(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d+(?:[+-]\d{4})? +/, '')
      .replace(/\[\d+:[0-9a-f]+\]/gi, '')
      .replace(/0x[0-9a-f]+/gi, '0x…')
      .slice(0, 260);
    count.set(said, (count.get(said) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1]).map(([said, times]) => `${times} × ${said}`);
}

const run = (command, args, options = {}) => execFileSync(command, args, { stdio: 'inherit', ...options });
const simctl = (...args) => execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', maxBuffer: 1e9 });

function pack(app, wanted) {
  const source = join(mkdtempSync(join(tmpdir(), 'parade-')), 'source.js');
  // the same two steps as the build with Xcode: one file of JavaScript, then the code of its engine. Pictures and models that are new go into the app, too
  run(
    'npx',
    `expo export:embed --platform ios --dev false --minify false --entry-file index.ts --bundle-output ${source} --assets-dest ${app}`.split(
      ' ',
    ),
    {
      cwd: join(ROOT, 'apps/mobile'),
      env: { ...process.env, EXPO_NO_TELEMETRY: '1', EXPO_PUBLIC_HARNESS: '1', EXPO_PUBLIC_PARADE: wanted || '.' },
    },
  );
  const machine = process.platform === 'darwin' ? 'osx-bin' : 'linux64-bin';
  const compiler = join(ROOT, 'node_modules/hermes-compiler/hermesc', machine, 'hermesc');
  run(compiler, ['-w', '-O', '-emit-binary', '-out', join(app, 'main.jsbundle'), source]);
  // a signature that names nobody is enough for a simulator, but without one the system refuses the keychain
  run('codesign', ['--force', '--sign', '-', '--preserve-metadata=identifier,entitlements,flags', app]);
}

/** Starts the app and listens until it has shown everything, has stopped, or nobody wants to wait any longer. */
function watch({ phone, id, name, photo }) {
  const said = [];
  const text = [];
  let missing = null;
  return new Promise((done) => {
    let app;
    const only = `process == "${name}" AND (subsystem == "com.facebook.react.log" OR subsystem == "")`;
    const log = spawn(
      'xcrun',
      `simctl spawn ${phone} log stream --level debug --style compact --predicate`.split(' ').concat(only),
      { stdio: ['ignore', 'pipe', 'inherit'] },
    );
    const end = (why) => {
      clearTimeout(late);
      log.removeAllListeners('exit').kill();
      app?.removeAllListeners('exit').kill();
      if (why) said.push(`✘ ${why}`);
      done({ said, missing, text: text.join('\n') });
    };
    const late = setTimeout(() => end(`Not ready after ${MINUTES} minutes.`), MINUTES * 60_000);
    log.on('exit', () => end('The log has stopped.'));
    const start = () => {
      // stays as long as the app runs
      app = spawn('xcrun', `simctl launch --console-pty ${phone} ${id}`.split(' '), {
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      for (const out of [app.stdout, app.stderr]) createInterface({ input: out }).on('line', (line) => text.push(line));
      app.on('exit', () => setTimeout(end, 2_000, 'The app has stopped.'));
    };
    createInterface({ input: log.stdout }).on('line', (line) => {
      // its first line says what it listens to. Before that it would miss the beginning
      if (!app) start();
      text.push(line);
      const news = heard(line);
      if (!news) return;
      if (news.kind === 'begins') missing = new Set(news.names);
      if (news.kind === 'waits')
        said.push(`✘ ${news.name}: not ready in time, still waits for ${news.words || 'the camera'}`);
      if (news.kind === 'stumbles') said.push(`✘ ${news.name}: ${news.words}`);
      if (news.kind === 'photo') {
        photo(news.name);
        missing?.delete(news.name);
        if (!said.some((one) => one.startsWith(`✘ ${news.name}:`))) said.push(`✓ ${news.name} (${news.words})`);
      }
      if (news.kind === 'ends') end();
    });
  });
}

async function play(app, way) {
  const kind = way === 'large letters' ? '.large' : way === 'without 3D' ? '.2d' : '';
  const about = (key) =>
    execFileSync('/usr/libexec/PlistBuddy', ['-c', `Print ${key}`, join(app, 'Info.plist')], {
      encoding: 'utf8',
    }).trim();
  const name = about('CFBundleExecutable');
  const { devices } = JSON.parse(simctl('list', 'devices', 'available', '--json'));
  const phone = Object.values(devices)
    .flat()
    .findLast((one) => one.name.startsWith('iPhone'));
  console.log(`On an ${phone.name}`);
  if (phone.state !== 'Booted') simctl('boot', phone.udid);
  simctl('bootstatus', phone.udid, '-b');
  simctl('install', phone.udid, app);
  if (kind === '.large') simctl('ui', phone.udid, 'content_size', 'accessibility-extra-extra-extra-large');

  mkdirSync(SHOTS, { recursive: true });
  const id = about('CFBundleIdentifier');
  // the scene waits until its name stands here (apps/mobile/src/debug/taken.ts): the first photos of a simulator take half a minute
  const note = join(simctl('get_app_container', phone.udid, id, 'data').trim(), 'Documents', 'parade.txt');
  mkdirSync(dirname(note), { recursive: true });
  writeFileSync(note, '');
  const photo = (picture) => {
    simctl('io', phone.udid, 'screenshot', join(SHOTS, `${picture}${kind}.png`));
    writeFileSync(note, picture);
  };
  const { said, missing, text } = await watch({ phone: phone.udid, id, name, photo });
  // where the app is when it never got to its first scene
  if (!missing || missing.size) photo('at-the-end');
  if (!missing) said.push('✘ The app never began. See the picture "at-the-end".');
  else for (const one of missing) said.push(`✘ ${one}: no picture`);
  const pictures = readdirSync(SHOTS).filter((file) => file.endsWith('.png'));
  run('sips', ['--resampleHeight', String(HEIGHT), ...pictures.map((file) => join(SHOTS, file))], { stdio: 'ignore' });

  console.log(said.join('\n'));
  // everything that the app and the engine said, to look something up: .shots/iphone/log.txt
  const lines = text.split('\n').map((line) => line.slice(0, 300));
  writeFileSync(join(SHOTS, 'log.txt'), `${lines.join('\n').slice(-1_500_000)}\n`);
  const all = complaints(text);
  if (all.length) console.log(`\nWhat the app and the engine complained about:\n${all.slice(0, 60).join('\n')}`);
  const reports = join(homedir(), 'Library/Logs/DiagnosticReports');
  const report = existsSync(reports) && readdirSync(reports).find((file) => file.startsWith(name));
  if (report) console.log(`\nThe app crashed:\n${readFileSync(join(reports, report), 'utf8').slice(0, 12_000)}`);
  return said.some((one) => one.startsWith('✘')) ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, folder, wanted = ''] = process.argv.slice(2);
  const app = folder && resolve(folder);
  if (!app || !existsSync(app)) {
    console.error(
      'node tools/parade-iphone.mjs --pack <Mirabrilla.app> ["names"]   or   --play <Mirabrilla.app> ["large letters" or "without 3D"]',
    );
    process.exitCode = 2;
  } else if (what === '--pack') pack(app, wanted);
  else process.exitCode = await play(app, wanted);
}
