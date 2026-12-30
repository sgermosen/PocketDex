/**
 * Pictures of every scene and screen from the real Android app, without building it again. Called by the job "phone" of .github/workflows/look.yml
 * (npm run look -- phone -g "garden|encounter"), and by hand on a computer with an Android SDK:
 *   node tools/parade.mjs --pack app.apk "garden|encounter"    puts a new JavaScript bundle into a finished app and signs it again
 *   node tools/parade.mjs --play app.apk                       installs it on the emulator that is running, and takes the pictures
 * What the app shows and in which order: apps/mobile/src/debug/parade.ts
 * With "unfold" behind --play the phone opens and folds at the end, and gets larger letters (npm run look -- phone -g "unfold: globe-calm").
 */
import { execFileSync, spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  renameSync,
  writeFileSync,
  writeSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';
import { lastWords } from './last-words.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const BUNDLE = 'assets/index.android.bundle';
const SHOTS = process.env.PARADE_SHOTS ?? join(ROOT, '.shots', 'phone');
/** Half the points of the phone in each direction: the emulator draws on the processor, and this is four times less work. */
const SMALL = { size: '540x1200', density: '210' };
/** The whole parade. The job of GitHub ends after 50 minutes. */
const MINUTES = 40;
/** The app speaks at least every five minutes (PATIENCE in parade.ts). Longer than this means that it has stopped somewhere. */
const SILENCE = 8;
/** So often an app that is gone is started again. */
const TRIES = 5;
/** And so often the whole phone is switched on again. */
const LIVES = 3;
/** The one scene that is not photographed in the app but in the list of open apps, and how long that list needs to stand still once the app has gone. */
const LIST = 'code-list';
/** The one scene in which Android refuses a photo of the app: there, black is right. */
const SECRET = 'code-hidden';
const LIST_MS = Number(process.env.PARADE_LIST_MS ?? 10_000);
/**
 * A phone that opens has another size and another density, and its owner chooses larger letters in the settings while the game waits behind them. Each
 * line says all of it, because a phone that was switched on again in between is closed. `behind` = the settings are in front meanwhile.
 */
const CLOSED = { ...SMALL, letters: '1.0' };
const OPEN = { size: '945x1260', density: '180', letters: '1.0' };
const MOVES = [
  ['unfold-1-wider', { ...OPEN, density: CLOSED.density }],
  ['unfold-2-open', OPEN],
  ['unfold-3-large-letters', { ...OPEN, letters: '1.3' }, 'behind'],
  ['unfold-4-closed', { ...CLOSED, letters: '1.3' }],
  ['unfold-5-as-before', CLOSED, 'behind'],
];
/** An emulator that has made a new window needs so long until everything is drawn in it. */
const UNFOLD_MS = Number(process.env.PARADE_UNFOLD_MS ?? 60_000);
/** An app that is busy drawing hears only after half a minute that it shall go. */
const LEAVES_S = 90;
/** An emulator of GitHub needs half a minute until it is awake. */
const BOOT_S = 300;
/** Whoever is not in the list of the computer after so many seconds has ended before it was awake. */
const APPEARS_S = Number(process.env.PARADE_APPEARS_S ?? 20);
/** So often it is started for one new life. */
const STARTS = 3;

/** What the app says in its log. null = something else. */
export function heard(line) {
  const [, kind, rest = ''] = line.match(/PARADE (begins|photo|waits|stumbles|ends)(?: (.*?))?'?\s*$/) ?? [];
  if (!kind) return null;
  if (kind === 'begins') return { kind, names: rest.split(' ').filter(Boolean) };
  const [name = '', ...words] = rest.split(' ');
  return kind === 'ends' ? { kind } : { kind, name, words: words.join(' ') };
}

/** Android says at its upper edge which windows lie on a light ground. null = its clock is dark, or this Android says nothing about it. */
export function whiteClock(dump) {
  const edges = dump.match(/AppearanceRegion\{[^}]*\}/g) ?? [];
  return edges.length && !edges.some((one) => one.includes('LIGHT_STATUS_BARS')) ? edges.join(' ') : null;
}

/**
 * Has the phone shown nothing at all? Then every line between its clock and its lower edge has only one colour, and no scene of ours looks like that.
 * PNG writes down how a line differs from its neighbours, so this can be seen without making the picture out of it.
 */
export function isEmpty(png) {
  const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)];
  const colours = png[25] === 6 ? 4 : 3;
  const parts = [];
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at))
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT')
      parts.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  const lines = inflateSync(Buffer.concat(parts));
  const long = 1 + width * colours;
  for (let y = Math.round(height * 0.1); y < Math.floor(height * 0.9); y++) {
    const line = lines.subarray(y * long, (y + 1) * long);
    // 0 = the colours as they are. All other ways of writing leave a zero where a point is like the one before it
    for (let x = 1 + colours; x < long; x++) if (line[x] !== (line[0] === 0 ? line[x - colours] : 0)) return false;
  }
  return true;
}

/** Lines in the log of the phone that nobody would see in a picture. */
const TROUBLE =
  /not registered yet|did you create it|unable to (load|generate)|failed to (load|compile|link)|error loading|cannot update shader|FATAL EXCEPTION|ReactNativeJS.*(Error|Invariant|Stumble )|E Viro/i;
/** The same complaint a hundred times is one line with a number, whatever addresses and times stand in it. */
export function troubles(log) {
  const count = new Map();
  for (const line of log.split(/\r?\n/)) {
    if (!TROUBLE.test(line)) continue;
    const said = line
      .replace(/^\d\d-\d\d \d\d:\d\d:\d\d\.\d+ +\d+ +\d+ /, '')
      .replace(/0x[0-9a-f]+/gi, '0x…')
      .slice(0, 260);
    count.set(said, (count.get(said) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1]).map(([said, times]) => `${times} × ${said}`);
}

const run = (command, args, options = {}) =>
  execFileSync(command, args, { stdio: 'inherit', env: { ...process.env, EXPO_NO_TELEMETRY: '1' }, ...options });

/** `constants` are for the bundle: EXPO_PUBLIC_*. Without them it is what a family installs. */
export function pack(apk, constants, keepsItsWindow = false) {
  const mobile = join(ROOT, 'apps/mobile');
  const work = mkdtempSync(join(tmpdir(), 'parade-'));
  const [source, code] = [join(work, 'source.js'), join(work, BUNDLE)];
  mkdirSync(dirname(code), { recursive: true });
  // the same two steps as the Gradle plugin of React Native: one file of JavaScript, then the code of its engine
  run(
    'npx',
    [
      'expo',
      'export:embed',
      '--platform',
      'android',
      '--dev',
      'false',
      '--minify',
      'false',
      '--entry-file',
      'index.ts',
      '--bundle-output',
      source,
      '--assets-dest',
      join(work, 'res'),
    ],
    { cwd: mobile, env: { ...process.env, ...constants } },
  );
  const machine = { linux: 'linux64-bin', darwin: 'osx-bin' }[process.platform];
  run(join(ROOT, 'node_modules/hermes-compiler/hermesc', machine, 'hermesc'), [
    '-w',
    '-O',
    '-emit-binary',
    '-out',
    code,
    source,
  ]);
  // Android reads the bundle without unpacking it, so it is stored as it is
  run('zip', ['-q', '-d', apk, BUNDLE, 'META-INF/*.SF', 'META-INF/*.RSA', 'META-INF/MANIFEST.MF']);
  run('zip', ['-q', '-0', apk, BUNDLE], { cwd: work });
  if (keepsItsWindow) {
    const manifest = 'AndroidManifest.xml';
    writeFileSync(join(work, manifest), oneWindow(execFileSync('unzip', ['-p', apk, manifest], { maxBuffer: 1e9 })));
    run('zip', ['-q', apk, manifest], { cwd: work });
  }

  const tools = join(process.env.ANDROID_HOME, 'build-tools');
  const newest = join(
    tools,
    readdirSync(tools)
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
      .at(-1),
  );
  const key = join(work, 'key.jks');
  run('keytool', [
    '-genkeypair',
    '-keystore',
    key,
    '-storepass',
    'parade',
    '-alias',
    'parade',
    '-keyalg',
    'RSA',
    '-keysize',
    '2048',
    '-dname',
    'CN=Parade',
  ]);
  run(join(newest, 'zipalign'), ['-f', '-p', '4', apk, `${apk}.aligned`]);
  renameSync(`${apk}.aligned`, apk);
  run(join(newest, 'apksigner'), ['sign', '--ks', key, '--ks-pass', 'pass:parade', apk]);
}

/** `density` and `fontScale` in the list of changes that a window of Android survives. */
const SURVIVES = 0x1000 | 0x40000000;
/**
 * The finished manifest with two more changes that our window survives, so that nobody has to build the app anew to see what it does then. Such a file is
 * a row of parts: kind and length, then the content. One part says which name means which attribute, the others are the tags.
 */
export function oneWindow(manifest) {
  const [bytes, windows] = [Buffer.from(manifest), []];
  let wanted = -1;
  for (let at = 8; at < bytes.length; at += bytes.readUInt32LE(at + 4)) {
    const kind = bytes.readUInt16LE(at);
    if (kind === 0x0180)
      for (let i = 0; i < (bytes.readUInt32LE(at + 4) - 8) / 4; i++)
        if (bytes.readUInt32LE(at + 8 + i * 4) === 0x0101001f) wanted = i;
    if (kind !== 0x0102) continue;
    const [first, size, count] = [24, 26, 28].map((far) => bytes.readUInt16LE(at + far));
    for (let i = 0; i < count; i++) {
      const one = at + 16 + first + i * size;
      // only our own window has "assetsPaths" in its list, the uppermost of all 32
      if (bytes.readUInt32LE(one + 4) === wanted && bytes[one + 19] & 0x80) windows.push(one + 16);
    }
  }
  if (windows.length !== 1) throw new Error(`One window should be in the manifest, and there are ${windows.length}`);
  bytes.writeUInt32LE((bytes.readUInt32LE(windows[0]) | SURVIVES) >>> 0, windows[0]);
  return bytes;
}

export const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1e9 });
/** Not an error when it finds nothing. */
export const ask = (command) => {
  try {
    return adb('shell', command).trim();
  } catch {
    return '';
  }
};

/** How the emulator was switched on, word for word. null = the phone is a real one, or its emulator has ended. */
export function switchedOn() {
  const line = execFileSync('ps', ['-eo', 'args='], { encoding: 'utf8', maxBuffer: 1e9 })
    .split('\n')
    .find((one) => /qemu-system\S* .*-avd /.test(one));
  return line ? line.trim().split(/ +/).slice(1) : null;
}
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
/**
 * An emulator that draws on the processor now and then ends by itself, in the middle of a scene and with everything on it (30 December: after 18
 * minutes). It is switched on again with the same words. true = it is awake, and what it had installed is still there.
 * What it says itself goes into `emulator.txt` in the folder `shots`.
 */
export async function revive(how, shots) {
  if (!how || !process.env.ANDROID_HOME || switchedOn()) return false;
  const words = openSync(join(shots, 'emulator.txt'), 'a');
  for (let start = 1; start <= STARTS; start++) {
    // The one before was a child of this program. It keeps its place in the list of the computer until we have heard of its end, and nobody hears
    // anything while a program waits without a pause: then the new one finds its phone taken and ends at once (the second time none ever came back)
    await pause(1_000);
    const emulator = join(process.env.ANDROID_HOME, 'emulator', 'emulator');
    const started = spawn(emulator, how, { detached: true, stdio: ['ignore', words, words] });
    started.once('exit', (code, signal) => writeSync(words, `It has ended with ${signal ?? code}\n`));
    started.unref();
    for (let second = 0; second < BOOT_S; second++) {
      if (ask('getprop sys.boot_completed') === '1') return true;
      if (second >= APPEARS_S && !switchedOn()) break;
      await pause(1_000);
    }
  }
  return false;
}

/** Why did the emulator end? What it has left behind itself, and what the machine has noted: no memory was left, for example. '' = nobody knows. */
export function obituary() {
  return [lastWords(), notes()].filter(Boolean).join(' | ');
}
function notes() {
  try {
    const all = execFileSync('sudo', ['-n', 'dmesg'], {
      encoding: 'utf8',
      maxBuffer: 1e9,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const about = all.split('\n').filter((line) => /qemu|emulator|out of memory|segfault/i.test(line));
    return about.slice(-3).join(' | ');
  } catch {
    return '';
  }
}

/** What the phone itself says about the end of an app, and about whoever came to the front instead. */
const FATE =
  /\b(Killing|Force (stopping|finishing|removing)|has died|ANR in|FATAL EXCEPTION|Fatal signal|Process: |START u\d|lowmemorykiller|Displayed)\b/;
/** Its own fault, and not the wish of the phone. */
const CRASH = /FATAL EXCEPTION|Fatal signal|ANR in/;
/**
 * An emulator without a graphics card can need longer for the very first picture than the five seconds that Android waits. It keeps what it has prepared, so
 * the next start is quicker, and no scene is at fault. On a real phone: step 5 of T-315.
 */
export const tooSlow = (ends) =>
  ends.some((one) => one.includes('ANR in')) && !ends.some((one) => /FATAL EXCEPTION|Fatal signal/.test(one));
/** What the phone writes down when the engine itself has crashed: why, and in which function. */
export const dumped = (line) => line.match(/ F DEBUG +: +(signal \d.*|Abort message.*|#\d\d pc .*)$/)?.[1] ?? null;
export const fate = (line, app, pid) =>
  FATE.test(line) && (line.includes(app) || (!!pid && new RegExp(`\\b${pid}\\b`).test(line)) || /START u\d/.test(line))
    ? line.trim().slice(0, 300)
    : null;

/** Makes an emulator ready for it. Returns the name of the app. */
export function install(apk, { size, density } = SMALL, only2D = false) {
  adb('install', '-r', apk);
  const app = adb('shell', 'pm', 'list', 'packages', '-3').match(/package:(\S*mirabrilla\S*)/i)[1];
  // The AR library asks for an sRGB surface, which only this driver of the emulator has (native.yml). With it Skia draws nothing there: the driver
  // promises three functions that the translation from ARM cannot call (berberis: eglGetProcAddress failed). No phone translates.
  if (!only2D) {
    adb('shell', 'settings', 'put', 'global', 'angle_gl_driver_selection_pkgs', app);
    adb('shell', 'settings', 'put', 'global', 'angle_gl_driver_selection_values', 'angle');
  }
  // The emulator has apps of its own, and "isn't responding" of one of them twice lay over every picture. The phone reads this wish only when its
  // screen changes, which is in the next two lines, and a message that is there already goes away together with its app
  adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1');
  adb('shell', 'wm', 'size', size);
  adb('shell', 'wm', 'density', density);
  for (const home of ask('pm list packages launcher').matchAll(/package:(\S+)/g)) ask(`am force-stop ${home[1]}`);
  adb('shell', 'svc', 'power', 'stayon', 'true');
  adb('logcat', '-G', '16M');
  adb('logcat', '-c');
  return app;
}

/** Is the app the one that has the whole screen? */
const frontOf = (app) =>
  ask('dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity"').includes(app);

async function play(apk, way) {
  const how = switchedOn();
  const [large, only2D] = [way === 'large letters', way === 'without 3D'];
  const app = install(apk, SMALL, only2D);
  // twice as large is as far as the settings of Android go
  if (large) adb('shell', 'settings', 'put', 'system', 'font_scale', '2.0');
  /** With a name it goes on there: src/debug/parade.ts reads the link that the app was opened with. */
  const start = (from) =>
    ask(
      `am start -n ${app}/.MainActivity${from ? ` -a android.intent.action.VIEW -d ${app.split('.').at(-1)}://parade/${from}` : ''}`,
    );
  start();

  mkdirSync(SHOTS, { recursive: true });
  /** null = the phone does not answer. */
  const photo = (name) => {
    try {
      const picture = execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e9 });
      writeFileSync(join(SHOTS, `${name}${large ? '.large' : only2D ? '.2d' : ''}.png`), picture);
      return picture;
    } catch {
      return null;
    }
  };
  /** Scenes of which the phone has shown nothing once. */
  const blank = new Set();
  let missing = null;
  let pid = '';
  let tries = 0;
  let stuck = '';
  let heardAt = Date.now();
  /** The list of open apps is wanted now, and nobody calls the app back. */
  let listing = false;
  /** The phone is being switched on again. */
  let asleep = false;
  /** Where the phone is with its MOVES, and how often it has ended in this one. */
  let [move, ended] = [way?.startsWith('unfold') ? 0 : MOVES.length, 0];
  /** It opens and folds in this moment, and the app has shown everything that was wanted. */
  let unfolding = null;
  /** So often the app has come to the end of its scenes, and so often it has begun. */
  let [finished, begun] = [0, 0];
  /** The phone has shown a picture since it was switched on. */
  let drawn = false;
  const [said, whole, ends, dump] = [[], [], [], []];
  let last = '';
  let over = false;
  let log = null;
  const stop = (why) => {
    if (why) said.push(`✘ ${why}`);
    over = true;
    log?.kill();
  };
  const late = setTimeout(() => stop(`Not finished after ${MINUTES} minutes`), MINUTES * 60_000);
  /** The last scene stays, and the phone changes around it. Is it still the same app, in the same window, and what is to be seen? */
  async function unfold(last) {
    while (!over && move < MOVES.length) {
      const [name, { size, density, letters }, behind] = MOVES[move];
      const [before, starts, lines] = [ask(`pidof ${app}`), begun, whole.length];
      ask('logcat -b events -c');
      if (behind) ask('am start -a android.settings.SETTINGS');
      if (behind) await pause(UNFOLD_MS / 6);
      ask(`wm size ${size}`);
      ask(`wm density ${density}`);
      ask(`settings put system font_scale ${letters}`);
      if (behind) {
        await pause(UNFOLD_MS / 6);
        start();
      }
      await pause(UNFOLD_MS);
      // the whole phone is gone. The log ends as well then, and whoever reads it switches the phone on again
      if (ask('echo here') !== 'here') return;
      const after = ask(`pidof ${app}`);
      const taken = photo(name);
      const news = ask(`logcat -b events -d | grep -E "wm_relaunch|wm_on_create_called|am_crash|am_anr|am_proc_died"`)
        .split('\n')
        .filter((line) => line.includes(app))
        .map((line) => line.replace(/^.* [IWE] (\w+) *: /, '$1 ').slice(0, 200));
      const told = whole.slice(lines).flatMap((line) => line.match(/PARADE window (.*?)'?\s*$/)?.[1] ?? []);
      const same = before && before === after;
      said.push(
        `${same && taken && !isEmpty(taken) ? '✓' : '✘'} ${name}: ${size} points of light, density ${density}, letters ${letters}: ${
          same ? 'the same process' : `the process ${before} is ${after || 'gone'}`
        }, ${begun > starts ? 'its JavaScript has begun anew' : 'its JavaScript went on'}${taken && isEmpty(taken) ? ', and the phone shows nothing' : ''}`,
        `    Android: ${news.join(' | ') || 'the window was not made anew'}`,
        `    the app: ${told.join(' | ') || 'has heard nothing of another size'}`,
      );
      move += 1;
      ended = 0;
      if (after) continue;
      said.push(
        `    ${ends.slice(-4).join(' | ') || 'nobody says why'}`,
        ...dump.slice(0, 12).map((one) => `    ${one}`),
      );
      ends.length = dump.length = 0;
      const until = finished;
      start(last);
      for (let ms = 0; finished === until && ms < SILENCE * 60_000; ms += 1_000) await pause(1_000);
    }
    stop();
  }
  const guard = setInterval(() => {
    if (asleep || unfolding) return;
    if (Date.now() - heardAt > SILENCE * 60_000) return stop(`The app has said nothing for ${SILENCE} minutes`);
    // the whole phone is gone, and that is no news about the app: its log ends in the same moment
    if (ask('echo here') !== 'here') return;
    const alive = ask(`pidof ${app}`);
    if (alive) {
      pid = alive;
      const front = ask('dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity"');
      if (!front || front.includes(app) || listing) return;
      said.push(`· Something else was in front, the app was called back: ${front.trim()}`);
      start();
      return;
    }
    if (!pid) return; // still on its way for the first time
    const next = missing ? [...missing][0] : '';
    photo(`gone-${tries + 1}`);
    const slow = !drawn && tooSlow(ends);
    const what = slow
      ? '· The first picture took longer than Android waits, and the app begins again'
      : ends.some((one) => CRASH.test(one))
        ? '✘ The app has crashed'
        : '· The phone has closed the app';
    said.push(
      `${what}${next ? ` at ${next}` : ''}: ${ends.slice(-4).join(' | ') || 'nobody says why'}`,
      ...dump.slice(0, 12).map((one) => `    ${one}`),
    );
    ends.length = dump.length = 0;
    pid = '';
    if (++tries > TRIES) return stop('It is gone too often');
    // twice at the same place: the others get their turn
    if (!slow && next && next === stuck) missing.delete(next) && said.push(`✘ ${next}: the app ends here every time`);
    if (!slow) stuck = next;
    if (missing && !missing.size) return stop();
    start(missing ? [...missing][0] : '');
  }, 10_000);

  for (let life = 1; !over; life++) {
    // one stream for everything: the memory of the phone holds only some minutes
    log = spawn('adb', ['logcat', '-v', 'threadtime'], { stdio: ['ignore', 'pipe', 'inherit'] });
    for await (const line of createInterface({ input: log.stdout })) {
      whole.push(line);
      const end = fate(line, app, pid);
      if (end) ends.push(end);
      const where = dumped(line);
      if (where) dump.push(where);
      const news = heard(line);
      if (!news) continue;
      heardAt = Date.now();
      if (news.kind === 'begins') {
        begun += 1;
        missing ??= new Set(news.names);
        last = news.names.at(-1);
      }
      if (news.kind === 'waits')
        said.push(`✘ ${news.name}: not ready after four minutes, still waits for ${news.words || 'the camera'}`);
      if (news.kind === 'stumbles') said.push(`✘ ${news.name}: ${news.words}`);
      if (news.kind === 'photo') {
        if (news.name === LIST) {
          listing = true;
          ask('input keyevent KEYCODE_APP_SWITCH');
          for (let second = 0; second < LEAVES_S && frontOf(app); second++) await pause(1_000);
          await pause(LIST_MS);
          if (frontOf(app)) said.push(`✘ ${LIST}: the app did not go away, so this is no picture of the list`);
        }
        const taken = photo(news.name);
        if (news.name === LIST) {
          start();
          listing = false;
          // a second picture because of the clock would show the app again and no list
          if (taken) missing?.delete(LIST);
          if (taken && !said.some((one) => one.startsWith(`✘ ${LIST}:`))) said.push(`✓ ${LIST} (${news.words})`);
          continue;
        }
        if (!taken) continue;
        drawn = true;
        if (news.name === SECRET) {
          if (!isEmpty(taken)) said.push(`✘ ${SECRET}: Android let us photograph the code of the globe`);
        } else if (isEmpty(taken)) {
          if (blank.has(news.name)) said.push(`✘ ${news.name}: the phone shows nothing of the app`);
          else {
            // what is drawn no longer reaches the glass. Whether that was the app or the phone is seen when the same scene comes in a new window
            blank.add(news.name);
            said.push(`· ${news.name}: the phone showed nothing of the app, which begins again there`);
            ask(`am force-stop ${app}`);
            pid = '';
            start(news.name);
            continue;
          }
        }
        // white letters on white paper: nobody can read the clock and the battery of the phone
        const clock = () => /on paper/.test(news.words) && whiteClock(ask('dumpsys window displays'));
        let white = clock();
        if (white) {
          // the app has asked, but the phone paints its clock a moment later
          await pause(3_000);
          photo(news.name);
          white = clock();
        }
        if (white) {
          // "apr=" is what a window has asked for: ours, or one that lies in front of it
          const asked = ask(
            `dumpsys window windows | grep -E "^ *Window #|apr=" | grep -o -E "Window\\{[^}]*\\}|apr=[A-Z_ ]*"`,
          );
          said.push(
            `✘ ${news.name}: the clock of the phone is white on paper, ${white}`,
            `    ${asked.split(/\s*\n/).join(' | ')}`,
          );
        }
        missing?.delete(news.name);
        if (!said.some((one) => one.startsWith(`✘ ${news.name}:`))) said.push(`✓ ${news.name} (${news.words})`);
      }
      if (news.kind === 'ends') {
        finished += 1;
        if (move < MOVES.length) {
          unfolding ??= unfold(last);
          continue;
        }
        over = true;
        break;
      }
    }
    log.kill();
    await unfolding;
    if (over) break;
    const next = unfolding ? MOVES[move][0] : missing ? [...missing][0] : '';
    const why = obituary();
    said.push(`· The phone itself has ended${next ? ` at ${next}` : ''}${why && `: ${why}`}`);
    asleep = true;
    if (life === LIVES || !(await revive(how, SHOTS))) {
      stop('The phone did not come back');
      break;
    }
    asleep = drawn = false;
    // twice at the same place: the others get their turn
    if (next && next === stuck) missing.delete(next) && said.push(`✘ ${next}: the phone ends here every time`);
    stuck = next;
    if (unfolding && ++ended > 1) {
      move += 1;
      ended = 0;
    }
    if (missing && !missing.size && move === MOVES.length) break;
    install(apk, SMALL, only2D);
    pid = '';
    heardAt = Date.now();
    start(unfolding ? last : missing ? [...missing][0] : '');
    unfolding = null;
  }
  clearTimeout(late);
  clearInterval(guard);
  // where the app is when it never got to its first scene
  if (!missing || missing.size) photo('at-the-end');
  if (!missing) said.push('✘ The app never began. See the picture "at-the-end".');
  else for (const name of missing) said.push(`✘ ${name}: no picture`);
  console.log(said.join('\n'));
  const complaints = troubles(whole.join('\n'));
  // everything that the app itself said and what the phone did with it, to look something up: .shots/phone/log.txt
  const own = new Set(
    whole.map((line) => line.match(/ (\d+) +\d+ I ReactNativeJS: '?PARADE begins/)?.[1]).filter(Boolean),
  );
  const lines = whole.filter((line) => own.has(line.match(/^\S+ \S+ +(\d+) /)?.[1]) || fate(line, app) || dumped(line));
  writeFileSync(
    join(SHOTS, 'log.txt'),
    `${lines
      .filter((line) => !/ MESA +: /.test(line))
      .map((line) => line.slice(0, 300))
      .join('\n')
      .slice(-1_500_000)}\n`,
  );
  if (complaints.length)
    console.log(`\nWhat the app and the engine complained about:\n${complaints.slice(0, 60).join('\n')}`);
  return said.some((one) => one.startsWith('✘')) ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, file, wanted = ''] = process.argv.slice(2);
  const apk = file && resolve(file);
  if (!apk || !existsSync(apk)) {
    console.error(
      'node tools/parade.mjs --pack <app.apk> ["names"]   or   --play <app.apk> ["large letters", "without 3D" or "unfold"]',
    );
    process.exitCode = 2;
  } else if (what === '--pack') {
    const scenes = wanted.replace(/^unfold in one window: /, '');
    pack(apk, { EXPO_PUBLIC_HARNESS: '1', EXPO_PUBLIC_PARADE: scenes || '.' }, scenes !== wanted);
  } else process.exitCode = await play(apk, wanted);
}
