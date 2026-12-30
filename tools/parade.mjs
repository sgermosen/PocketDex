/**
 * Pictures of every scene and screen from the real Android app, without building it again. Called by the job "phone" of .github/workflows/look.yml
 * (npm run look -- phone -g "garden|encounter"), and by hand on a computer with an Android SDK:
 *   node tools/parade.mjs --pack app.apk "garden|encounter"    puts a new JavaScript bundle into a finished app and signs it again
 *   node tools/parade.mjs --play app.apk                       installs it on the emulator that is running, and takes the pictures
 * What the app shows and in which order: apps/mobile/src/debug/parade.ts
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const BUNDLE = 'assets/index.android.bundle';
const SHOTS = join(ROOT, '.shots', 'phone');
/** Half the points of the phone in each direction: the emulator draws on the processor, and this is four times less work. */
const SMALL = { size: '540x1200', density: '210' };
const MINUTES = 25;

/** What the app says in its log. null = something else. */
export function heard(line) {
  const [, kind, rest = ''] = line.match(/PARADE (begins|photo|waits|stumbles|ends)(?: (.*?))?'?\s*$/) ?? [];
  if (!kind) return null;
  if (kind === 'begins') return { kind, names: rest.split(' ').filter(Boolean) };
  const [name = '', ...words] = rest.split(' ');
  return kind === 'ends' ? { kind } : { kind, name, words: words.join(' ') };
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

const run = (command, args, options = {}) => execFileSync(command, args, { stdio: 'inherit', ...options });

function pack(apk, wanted) {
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
    { cwd: mobile, env: { ...process.env, EXPO_PUBLIC_HARNESS: '1', EXPO_PUBLIC_PARADE: wanted || '.' } },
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

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1e9 });

async function play(apk) {
  adb('install', '-r', apk);
  const app = adb('shell', 'pm', 'list', 'packages', '-3').match(/package:(\S*mirabrilla\S*)/i)[1];
  // the AR library asks for an sRGB surface, which only this driver of the emulator has (native.yml)
  adb('shell', 'settings', 'put', 'global', 'angle_gl_driver_selection_pkgs', app);
  adb('shell', 'settings', 'put', 'global', 'angle_gl_driver_selection_values', 'angle');
  adb('shell', 'wm', 'size', SMALL.size);
  adb('shell', 'wm', 'density', SMALL.density);
  adb('shell', 'svc', 'power', 'stayon', 'true');
  adb('logcat', '-G', '16M');
  adb('logcat', '-c');
  adb('shell', 'monkey', '-p', app, '-c', 'android.intent.category.LAUNCHER', '1');

  mkdirSync(SHOTS, { recursive: true });
  const photo = (name) =>
    writeFileSync(join(SHOTS, `${name}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e9 }));
  let missing = null;
  const said = [];
  const log = spawn('adb', ['logcat', '-v', 'raw', '-s', 'ReactNativeJS:V'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const late = setTimeout(() => log.kill(), MINUTES * 60_000);
  for await (const line of createInterface({ input: log.stdout })) {
    const news = heard(line);
    if (!news) continue;
    if (news.kind === 'begins') missing = new Set(news.names);
    if (news.kind === 'waits')
      said.push(`✘ ${news.name}: not ready after four minutes, still waits for ${news.words || 'the camera'}`);
    if (news.kind === 'stumbles') said.push(`✘ ${news.name}: ${news.words}`);
    if (news.kind === 'photo') {
      photo(news.name);
      missing?.delete(news.name);
      if (!said.some((one) => one.startsWith(`✘ ${news.name}:`))) said.push(`✓ ${news.name} (${news.words} s)`);
    }
    if (news.kind === 'ends') break;
  }
  clearTimeout(late);
  log.kill();
  // where the app is when it never got to its first scene
  if (!missing || missing.size) photo('at-the-end');
  if (!missing) said.push('✘ The app never began. See the picture "at-the-end".');
  else for (const name of missing) said.push(`✘ ${name}: no picture`);
  console.log(said.join('\n'));
  const whole = adb('logcat', '-d', '-v', 'threadtime');
  const complaints = troubles(whole);
  // everything that the app itself said, to look something up: .shots/phone/log.txt
  const own = whole.match(/ (\d+) +\d+ I ReactNativeJS: '?PARADE begins/)?.[1];
  const lines = whole.split(/\r?\n/).filter((line) => own && new RegExp(`^\\S+ \\S+ +${own} `).test(line));
  writeFileSync(
    join(SHOTS, 'log.txt'),
    `${lines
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
    console.error('node tools/parade.mjs --pack <app.apk> ["names"]   or   --play <app.apk>');
    process.exitCode = 2;
  } else if (what === '--pack') pack(apk, wanted);
  else process.exitCode = await play(apk);
}
