import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { oneWindow, tooSlow } from '../parade.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'parade-test-'));
afterAll(() => rmSync(work, { recursive: true, force: true }));

/** Two programs and an emulator that only write down what was asked of them. What the app says in each life of the phone stands in log-1, log-2 … */
const adb = `#!/bin/sh
cd "$PHONE"
case "$*" in
  "logcat -v threadtime")
    life=$(cat life)
    cat "log-$life"
    grep -q "PARADE ends" "log-$life" && { while [ -f on ]; do sleep 0.05; done; exit; }
    # it ends as soon as the last picture was taken
    wanted=$(cat $(seq -f "log-%g" 1 "$life") | grep -c "PARADE photo")
    until [ "$(wc -l < taken)" -ge "$wanted" ]; do sleep 0.05; done
    rm on ;;
  "exec-out screencap -p")
    [ -f on ] || exit 1
    echo one >> taken
    cat "$([ -f "empty-$(wc -l < taken | tr -d ' ')" ] && echo empty.png || echo full.png)" ;;
  "shell pm list packages -3") echo package:com.example.mirabrilla ;;
  "shell getprop sys.boot_completed") [ -f on ] && echo 1 ;;
  "shell echo here") [ -f on ] && echo here ;;
  "shell pidof"*) [ -f on ] && cat pid ;;
  "shell logcat -b events -d"*) cat "events-$(wc -l < moved | tr -d ' ')" 2> /dev/null ;;
  "shell settings put system font_scale"*)
    echo "$(tail -1 sized) $*" >> moved
    # what the app and the phone do then
    then=then-$(wc -l < moved | tr -d ' ')
    if [ -f "$then" ]; then . "./$then"; fi ;;
  "shell wm density"*) echo "$*" >> sized ;;
  "shell am start"* | "shell am force-stop"* | "shell input"*) echo "$*" >> asked ;;
  install*) echo install >> asked ;;
esac
`;
const ps = `#!/bin/sh
[ -f "$PHONE/on" ] && echo "/sdk/emulator/qemu/linux-x86_64/qemu-system-x86_64-headless -port 5554 -avd test -no-window"
echo "node tools/parade.mjs"
`;
/** Like the real one it lets nobody else have its phone as long as the computer knows it, and that is until somebody has heard of its end. */
const emulator = `#!/bin/sh
cd "$PHONE"
echo "emulator $*" >> asked
if [ -f lock ] && kill -0 "$(cat lock)" 2> /dev/null; then echo "this phone is taken"; exit 1; fi
if [ -f stumbles ]; then rm stumbles; echo "no room for a phone"; exit 1; fi
echo $$ > lock
echo $(($(cat life) + 1)) > life
touch on
while [ -f on ]; do sleep 0.05; done
`;
const tool = (path: string, text: string): void => {
  writeFileSync(path, text);
  chmodSync(path, 0o755);
};
const says = (...words: string[]): string =>
  words.map((one) => `12-30 08:24:36.420  4420  4501 I ReactNativeJS: 'PARADE ${one}'\n`).join('');

let phone = '';
beforeEach(() => {
  way = [];
  phone = mkdtempSync(join(work, 'phone-'));
  mkdirSync(join(phone, 'bin'));
  mkdirSync(join(phone, 'sdk', 'emulator'), { recursive: true });
  tool(join(phone, 'bin', 'adb'), adb);
  tool(join(phone, 'bin', 'ps'), ps);
  // what the kernel of this computer has noted is nobody's business here
  tool(join(phone, 'bin', 'sudo'), '#!/bin/sh\n');
  tool(join(phone, 'sdk', 'emulator', 'emulator'), emulator);
  for (const [name, text] of [
    ['app.apk', ''],
    ['life', '1'],
    ['on', ''],
    ['asked', ''],
    ['taken', ''],
    ['moved', ''],
    ['sized', ''],
    ['pid', '4420'],
  ] as const)
    writeFileSync(join(phone, name), text);
  writeFileSync(
    join(phone, 'full.png'),
    png((x, y) => (x * 7 + y * 3) % 256),
  );
  writeFileSync(
    join(phone, 'empty.png'),
    png((_x, y) => (y < 2 ? 200 : 0)),
  );
});
/** 30 x 40 points in grey, each line written in the next of the five ways that PNG knows. */
function png(grey: (x: number, y: number) => number): Buffer {
  const [width, height, all] = [30, 40, [] as number[]];
  const at = (x: number, y: number, c: number): number => (x < 0 || y < 0 ? 0 : c === 3 ? 255 : grey(x, y));
  for (let y = 0; y < height; y++) {
    all.push(y % 5);
    for (let x = 0; x < width; x++)
      for (let c = 0; c < 4; c++) {
        const [left, up, both] = [at(x - 1, y, c), at(x, y - 1, c), at(x - 1, y - 1, c)];
        const near = [left, up, both].sort(
          (a, b) => Math.abs(left + up - both - a) - Math.abs(left + up - both - b),
        )[0]!;
        all.push((at(x, y, c) - [0, left, up, (left + up) >> 1, near][y % 5]! + 256) % 256);
      }
  }
  const part = (name: string, bytes: Buffer): Buffer => {
    const long = Buffer.alloc(4);
    long.writeUInt32BE(bytes.length);
    // nobody reads the number that proves the bytes
    return Buffer.concat([long, Buffer.from(name), bytes, Buffer.alloc(4)]);
  };
  const head = Buffer.from([0, 0, 0, width, 0, 0, 0, height, 8, 6, 0, 0, 0]);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    part('IHDR', head),
    part('IDAT', deflateSync(Buffer.from(all))),
    part('IEND', Buffer.alloc(0)),
  ]);
}
/** The first picture that is taken has the number 1. */
const showsNothingIn = (...pictures: number[]): void =>
  pictures.forEach((number) => {
    writeFileSync(join(phone, `empty-${number}`), '');
  });

let way: string[] = [];
function parade(...lives: string[]) {
  lives.forEach((text, i) => {
    writeFileSync(join(phone, `log-${i + 1}`), text);
  });
  const { status, stdout } = spawnSync(
    process.execPath,
    ['tools/parade.mjs', '--play', join(phone, 'app.apk'), ...way],
    {
      cwd: root,
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${join(phone, 'bin')}:${process.env.PATH}`,
        ANDROID_HOME: join(phone, 'sdk'),
        PARADE_SHOTS: join(phone, 'shots'),
        PARADE_LIST_MS: '1',
        PARADE_APPEARS_S: '1',
        PARADE_UNFOLD_MS: '6',
        PHONE: phone,
        // an emulator that this computer has really used may have left something behind there
        TMPDIR: phone,
      },
    },
  );
  const shots = join(phone, 'shots');
  return {
    status,
    said: stdout.split('\n').filter(Boolean),
    asked: readFileSync(join(phone, 'asked'), 'utf8').trim().split('\n'),
    taken: readFileSync(join(phone, 'taken'), 'utf8').trim().split('\n').length,
    pictures: existsSync(shots) ? readdirSync(shots).filter((name) => name.endsWith('.png')) : [],
  };
}

describe('an emulator that ends in the middle of the parade', () => {
  it('is switched on again with the same words, and the parade goes on where it stopped', () => {
    const { status, said, asked, pictures } = parade(
      says('begins garden match coop', 'photo garden 3 s', 'photo match 4 s'),
      says('begins garden match coop', 'photo coop 5 s', 'ends'),
    );
    expect(said).toEqual(['✓ garden (3 s)', '✓ match (4 s)', '· The phone itself has ended at coop', '✓ coop (5 s)']);
    expect(status).toBe(0);
    expect(pictures.sort()).toEqual(['coop.png', 'garden.png', 'match.png']);
    expect(asked).toEqual([
      'install',
      'shell am start -n com.example.mirabrilla/.MainActivity',
      'emulator -port 5554 -avd test -no-window',
      'install',
      'shell am start -n com.example.mirabrilla/.MainActivity -a android.intent.action.VIEW -d mirabrilla://parade/coop',
    ]);
  });

  it('is started once more when it ends before it is awake, and its own words are kept', () => {
    writeFileSync(join(phone, 'stumbles'), '');
    const { status, said, asked } = parade(
      says('begins garden coop', 'photo garden 3 s'),
      says('begins garden coop', 'photo coop 5 s', 'ends'),
    );
    expect(said.at(-1)).toBe('✓ coop (5 s)');
    expect(status).toBe(0);
    expect(asked.filter((one) => one.startsWith('emulator '))).toHaveLength(2);
    expect(readFileSync(join(phone, 'shots', 'emulator.txt'), 'utf8')).toBe(
      'no room for a phone\nIt has ended with 1\n',
    );
  });

  it('leaves out a scene in which it ends every time, and says so', () => {
    const { status, said, pictures } = parade(
      says('begins garden coop match', 'photo garden 3 s'),
      says('begins garden coop match'),
      says('begins garden coop match', 'photo match 4 s', 'ends'),
    );
    expect(said).toEqual([
      '✓ garden (3 s)',
      '· The phone itself has ended at coop',
      '· The phone itself has ended at coop',
      '✘ coop: the phone ends here every time',
      '✓ match (4 s)',
    ]);
    expect(status).toBe(1);
    expect(pictures.sort()).toEqual(['garden.png', 'match.png']);
  });

  it('is left alone after the third time', () => {
    const { status, said } = parade(
      says('begins a b c d', 'photo a 1 s'),
      says('begins a b c d', 'photo b 1 s'),
      says('begins a b c d', 'photo c 1 s'),
    );
    expect(said.slice(-3)).toEqual([
      '· The phone itself has ended at d',
      '✘ The phone did not come back',
      '✘ d: no picture',
    ]);
    expect(status).toBe(1);
  });
});

it('the list of open apps is photographed from outside, and then the app is called back', () => {
  const { status, asked, pictures, taken } = parade(
    says('begins code-list code-after', 'photo code-list 3 s, on paper', 'photo code-after 4 s', 'ends'),
  );
  expect(status).toBe(0);
  // once: a second look at the clock would photograph the app that has come back
  expect(taken).toBe(2);
  expect(pictures.sort()).toEqual(['code-after.png', 'code-list.png']);
  expect(asked.slice(-2)).toEqual([
    'shell input keyevent KEYCODE_APP_SWITCH',
    'shell am start -n com.example.mirabrilla/.MainActivity',
  ]);
});

describe('a phone that shows nothing of the app', () => {
  it('gets the same scene once more in a new window, and all is well', () => {
    showsNothingIn(2);
    const { status, said, asked } = parade(
      says('begins garden match', 'photo garden 3 s', 'photo match 4 s', 'photo match 9 s', 'ends'),
    );
    expect(said).toEqual([
      '✓ garden (3 s)',
      '· match: the phone showed nothing of the app, which begins again there',
      '✓ match (9 s)',
    ]);
    expect(status).toBe(0);
    expect(asked.slice(-2)).toEqual([
      'shell am force-stop com.example.mirabrilla',
      'shell am start -n com.example.mirabrilla/.MainActivity -a android.intent.action.VIEW -d mirabrilla://parade/match',
    ]);
  });

  it('is a fault when it happens twice, and the others still get their turn', () => {
    showsNothingIn(1, 2);
    const { status, said } = parade(
      says('begins garden match', 'photo garden 3 s', 'photo garden 8 s', 'photo match 4 s', 'ends'),
    );
    expect(said).toEqual([
      '· garden: the phone showed nothing of the app, which begins again there',
      '✘ garden: the phone shows nothing of the app',
      '✓ match (4 s)',
    ]);
    expect(status).toBe(1);
  });

  it('is right while the code of the globe is open, and only then', () => {
    const { status, said } = parade(says('begins code-hidden', 'photo code-hidden 3 s', 'ends'));
    expect(said).toEqual(['✘ code-hidden: Android let us photograph the code of the globe']);
    expect(status).toBe(1);
    showsNothingIn(2);
    expect(parade(says('begins code-hidden', 'photo code-hidden 3 s', 'ends')).said).toEqual(['✓ code-hidden (3 s)']);
  });
});

describe('an app that is gone before it has shown its first picture', () => {
  const waited =
    '12-30 14:34:57.390   579   703 I WindowManager: ANR in Window{b52f98d u0 com.example.mirabrilla/com.example.mirabrilla.MainActivity}. Reason:Input dispatching timed out';
  const killed =
    '12-30 14:34:57.994   579   604 I ActivityManager: Killing 3034:com.example.mirabrilla/u0a209 (adj 0): user request after error';

  it('was only too slow when Android did not want to wait any longer', () => {
    expect(tooSlow([waited, killed])).toBe(true);
  });

  it('has crashed when it fell over itself, also when Android had begun to wait', () => {
    const fell =
      '12-30 14:34:50.100  3034  3034 F libc    : Fatal signal 11 (SIGSEGV), code 1 in tid 3034 (mple.mirabrilla)';
    expect(tooSlow([fell, killed])).toBe(false);
    expect(tooSlow([waited, fell])).toBe(false);
    expect(tooSlow([killed])).toBe(false);
  });
});

describe('a phone that opens at the end', () => {
  const all = ['unfold-1-wider', 'unfold-2-open', 'unfold-3-large-letters', 'unfold-4-closed', 'unfold-5-as-before'];
  const moved = (): string[] => readFileSync(join(phone, 'moved'), 'utf8').trim().split('\n').filter(Boolean);
  const played = says('begins garden', 'photo garden 3 s', 'ends');

  it('does so only when somebody has asked for it', () => {
    expect(parade(played).pictures).toEqual(['garden.png']);
    expect(moved()).toEqual([]);
  });

  it('gets a picture after each move, and says whether the app has noticed anything', () => {
    way = ['unfold'];
    writeFileSync(
      join(phone, 'events-2'),
      '12-30 15:40:01.100   579   604 I wm_relaunch_resume_activity: [0,123,45,com.example.mirabrilla/.MainActivity]\n',
    );
    const { status, said, pictures, asked } = parade(played);
    expect(status).toBe(0);
    expect(pictures.sort()).toEqual(['garden.png', ...all.map((name) => `${name}.png`)]);
    expect(moved()[1]).toBe('shell wm density 180 shell settings put system font_scale 1.0');
    expect(moved().at(-1)).toBe('shell wm density 210 shell settings put system font_scale 1.0');
    expect(said.slice(4, 7)).toEqual([
      '✓ unfold-2-open: 945x1260 points of light, density 180, letters 1.0: the same process, its JavaScript went on',
      '    Android: wm_relaunch_resume_activity [0,123,45,com.example.mirabrilla/.MainActivity]',
      '    the app: has heard nothing of another size',
    ]);
    // twice somebody goes to the settings and comes back
    expect(asked.filter((one) => one.includes('android.settings.SETTINGS'))).toHaveLength(2);
  });

  it('knows when our own app has ended, and goes on with a new one', () => {
    way = ['unfold'];
    writeFileSync(join(phone, 'then-2'), 'echo 5555 > pid');
    const { status, said } = parade(played);
    expect(status).toBe(1);
    expect(said.filter((one) => one.startsWith('✘'))).toEqual([
      '✘ unfold-2-open: 945x1260 points of light, density 180, letters 1.0: the process 4420 is 5555, its JavaScript went on',
    ]);
  });

  it('is switched on again when the whole phone has ended, and goes on with the same move', () => {
    way = ['unfold'];
    writeFileSync(join(phone, 'then-2'), 'rm on then-2');
    const { status, said, pictures } = parade(played, played);
    expect(said).toContain('· The phone itself has ended at unfold-2-open');
    expect(said.filter((one) => one.startsWith('✓ unfold'))).toHaveLength(5);
    expect(status).toBe(0);
    expect(pictures).toHaveLength(6);
  });
});

describe('a window that survives the opening of a phone', () => {
  const word = (...all: number[]): Buffer => {
    const bytes = Buffer.alloc(all.length * 4);
    all.forEach((one, i) => {
      bytes.writeUInt32LE(one >>> 0, i * 4);
    });
    return bytes;
  };
  const part = (kind: number, ...content: number[]): Buffer =>
    Buffer.concat([word(kind, 8 + content.length * 4), word(...content)]);
  /** A tag with two attributes, the way Android writes it: 20 bytes each, the third word says how long it is and what kind of value comes. */
  const activity = (changes: number): Buffer =>
    part(
      0x0102,
      1,
      -1,
      -1,
      9,
      20 | (20 << 16),
      2,
      0,
      -1,
      0,
      -1,
      8 | (0x12 << 24),
      -1,
      -1,
      1,
      -1,
      8 | (0x11 << 24),
      changes,
    );
  const manifest = (...changes: number[]): Buffer =>
    Buffer.concat([word(0x00080003, 0), part(0x0180, 0x01010010, 0x0101001f), ...changes.map(activity)]);

  it('is ours, and those of the libraries stay as they are', () => {
    expect(oneWindow(manifest(0x04a0, 0x80002fb4))).toEqual(manifest(0x04a0, 0xc0003fb4));
  });
  it('has to be there once', () => {
    expect(() => oneWindow(manifest(0x04a0))).toThrow('there are 0');
  });
});
