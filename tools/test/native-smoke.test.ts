/** .github/scripts/*-smoke.sh start the finished apps once. Here they get a pretend phone, and have to notice whatever goes wrong on it. */
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** The phone keeps in a folder which process its game has, how often it was started, and how many links and pictures there were. WRONG: see `CASES`. */
const PHONE = [
  '#!/usr/bin/env bash',
  'get() { cat "$PHONE/$1" 2>/dev/null || echo 0; }',
  'put() { echo "$2" > "$PHONE/$1"; }',
  'begin() { put starts $(($(get starts) + 1)); put game $(($(get starts) + 100)); }',
  'end() { put game 0; [ "$WRONG" != "$1" ] || echo "it crashed" > "$REPORT"; }',
  'runs() { [ "$(get game)" != 0 ]; }',
  'link() {',
  '  [ "$WRONG" != unknown ] || return 1',
  '  put links $(($(get links) + 1)); put pictures 0',
  '  [ "$WRONG $(get links)" != "ends-with-link 1" ] || end',
  '  runs || begin',
  '  [ "$WRONG $(get links)" != "crashes-later 2" ] || end crashes-later',
  '}',
  // a picture is the word that tools/question-in-picture.mjs has for it
  'picture() {',
  '  put pictures $(($(get pictures) + 1))',
  '  case "$WRONG $(get links) $(get pictures)" in "crashes 0 2" | "ends 0 2") end crashes ;; esac',
  '  if ! runs; then echo nothing',
  '  elif [ "$(get links)" = 0 ]; then [ "$WRONG" = card-before ] && echo card || echo nothing',
  '  elif [ "$WRONG" = open ]; then echo page',
  // the question takes its time to come
  '  elif [ "$WRONG" = silent ] || [ "$(get pictures)" = 1 ]; then echo nothing',
  '  else [ "$WRONG" = squeezed ] && echo squeezed || echo card; fi',
  '}',
  'said() { [ "$WRONG" != trips ] || echo "ReactNativeJS: Stumble at the album"; }',
];
const PROGRAMS: Record<string, string[]> = {
  adb: [
    ...PHONE,
    'case "$*" in',
    '  *" monkey "*) begin ;;',
    '  *"am start"*) link && echo "Status: ok" || echo "Error: Activity not started, unable to resolve Intent" ;;',
    '  *force-stop*) end ;;',
    '  *screencap*) picture ;;',
    '  *pidof*) runs && get game ;;',
    '  *"-b crash") cat "$REPORT" 2>/dev/null || true ;;',
    '  "logcat -d") echo "Viro: Acquired sRGB framebuffer"; said ;;',
    'esac',
  ],
  xcrun: [
    ...PHONE,
    'case "$*" in',
    '  *"list devices"*) echo "    iPhone 17 (2842ADE0-EA39-4B18-B79F-3874B9EB5ECE) (Shutdown)" ;;',
    '  *" launch "*) begin ;;',
    '  *openurl*) link ;;',
    '  *terminate*) runs && end ;;',
    '  *screenshot*) for file in "$@"; do :; done; picture > "$file" ;;',
    '  *launchctl*) echo "77 0 com.apple.other"; echo "$(get game | sed "s/^0$/-/") 0 UIKitApplication:com.example.game[cfc3][rb-legacy]" ;;',
    '  *"log show"*) said ;;',
    'esac',
  ],
  // for `node -p` something out of brand.json, for every other program a picture
  node: ['#!/bin/sh', 'case "$*" in *android.package*) echo com.example.game ;; -p*) echo game ;; *) cat "$2" ;; esac'],
  PlistBuddy: ['#!/bin/sh', 'case "$*" in *Identifier*) echo com.example.game ;; *) echo Game ;; esac'],
  stat: ['#!/bin/sh', 'echo 900000'],
  sleep: ['#!/bin/sh'],
};
const APPS = {
  android: 'apps/mobile/android/app/build/outputs/apk/release/app-release.apk',
  ios: 'apps/mobile/ios/build/Build/Products/Release-iphonesimulator/Game.app/Info.plist',
};
const REPORTS = {
  android: 'home/crash.txt',
  ios: 'home/Library/Logs/DiagnosticReports/Game-2027-01-02-030405.ips',
};

/** Seconds to wait where no question will ever come. */
const WAITS: Record<string, string> = { silent: '1', unknown: '1', open: '2', 'crashes-later': '2' };

function start(system: keyof typeof APPS, wrong: string): { code: number | null; said: string } {
  const folder = mkdtempSync(join(tmpdir(), 'game-smoke-'));
  try {
    for (const path of ['bin/-', 'phone/-', APPS[system], REPORTS[system]])
      mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, APPS[system]), '');
    for (const [name, lines] of Object.entries(PROGRAMS)) {
      writeFileSync(join(folder, 'bin', name), `${lines.join('\n')}\n`);
      chmodSync(join(folder, 'bin', name), 0o755);
    }
    const script = readFileSync(fileURLToPath(new URL(`../../.github/scripts/${system}-smoke.sh`, import.meta.url)));
    writeFileSync(join(folder, 'smoke.sh'), String(script).replaceAll('/usr/libexec/PlistBuddy', 'PlistBuddy'));
    const { status, stdout, stderr } = spawnSync('bash', ['smoke.sh'], {
      cwd: folder,
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${join(folder, 'bin')}:${process.env['PATH']}`,
        HOME: join(folder, 'home'),
        PHONE: join(folder, 'phone'),
        REPORT: join(folder, REPORTS[system]),
        WRONG: wrong,
        PATIENCE: WAITS[wrong] ?? '20',
      },
    });
    return { code: status, said: stdout + stderr };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const CASES: ReadonlyArray<readonly [what: string, wrong: string, said: RegExp]> = [
  ['crashes before anybody sends a link, and the link brings it back', 'crashes', /the app crashed/],
  ['ends without a word before that, and the link brings it back', 'ends', /has ended before the first invitation/],
  ['ends with the first link and starts again', 'ends-with-link', /has ended before the first invitation or with it/],
  ['crashes when a link starts it', 'crashes-later', /the app crashed/],
  ['shows that it has tripped', 'trips', /app crashed or logged an error|page "I tripped"/],
  ['does not know its own links', 'unknown', /does not open its own links/],
  ['asks nobody', 'silent', /no grown-up was asked/],
  ['opens a page of the family and asks nobody', 'open', /there is: page[\s\S]*no grown-up was asked/],
  ['asks without words', 'squeezed', /squeezes the question/],
  ['shows a card that nobody has sent for', 'card-before', /was there before the first invitation \(card\)/],
];

describe.each(['android', 'ios'] as const)('the first start of the finished app: %s', { timeout: 60_000 }, (system) => {
  it('is green when a grown-up is asked both times', () => {
    const { code, said } = start(system, 'nothing');
    expect(said.match(/a grown-up was asked/g), said).toHaveLength(2);
    expect(code, said).toBe(0);
  });

  it.each(CASES)('is red when the app %s', (_, wrong, words) => {
    const { code, said } = start(system, wrong);
    expect(said).toMatch(words);
    expect(code).toBe(1);
  });
});
