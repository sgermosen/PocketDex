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
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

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
    grep -q "PARADE ends" "log-$life" && exec sleep 60
    # it ends as soon as the last picture was taken
    wanted=$(cat $(seq -f "log-%g" 1 "$life") | grep -c "PARADE photo")
    until [ "$(wc -l < taken)" -ge "$wanted" ]; do sleep 0.05; done
    rm on ;;
  "exec-out screencap -p") [ -f on ] && echo picture && echo one >> taken || exit 1 ;;
  "shell pm list packages -3") echo package:com.example.mirabrilla ;;
  "shell getprop sys.boot_completed") [ -f on ] && echo 1 ;;
  "shell echo here") [ -f on ] && echo here ;;
  "shell am start"* | "shell input"*) echo "$*" >> asked ;;
  install*) echo install >> asked ;;
esac
`;
const ps = `#!/bin/sh
[ -f "$PHONE/on" ] && echo "/sdk/emulator/qemu/linux-x86_64/qemu-system-x86_64-headless -port 5554 -avd test -no-window"
echo "node tools/parade.mjs"
`;
const emulator = `#!/bin/sh
cd "$PHONE"
echo "emulator $*" >> asked
echo $(($(cat life) + 1)) > life
touch on
`;
const tool = (path: string, text: string): void => {
  writeFileSync(path, text);
  chmodSync(path, 0o755);
};
const says = (...words: string[]): string =>
  words.map((one) => `12-30 08:24:36.420  4420  4501 I ReactNativeJS: 'PARADE ${one}'\n`).join('');

let phone = '';
beforeEach(() => {
  phone = mkdtempSync(join(work, 'phone-'));
  mkdirSync(join(phone, 'bin'));
  mkdirSync(join(phone, 'sdk', 'emulator'), { recursive: true });
  tool(join(phone, 'bin', 'adb'), adb);
  tool(join(phone, 'bin', 'ps'), ps);
  tool(join(phone, 'sdk', 'emulator', 'emulator'), emulator);
  for (const [name, text] of [
    ['app.apk', ''],
    ['life', '1'],
    ['on', ''],
    ['asked', ''],
    ['taken', ''],
  ] as const)
    writeFileSync(join(phone, name), text);
});

function parade(...lives: string[]) {
  lives.forEach((text, i) => {
    writeFileSync(join(phone, `log-${i + 1}`), text);
  });
  const { status, stdout } = spawnSync(process.execPath, ['tools/parade.mjs', '--play', join(phone, 'app.apk')], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${join(phone, 'bin')}:${process.env.PATH}`,
      ANDROID_HOME: join(phone, 'sdk'),
      PARADE_SHOTS: join(phone, 'shots'),
      PARADE_LIST_MS: '1',
      PHONE: phone,
    },
  });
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
