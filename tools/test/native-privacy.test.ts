import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { afterAll, describe, expect, it } from 'vitest';
import rules from '../../apps/mobile/privacy-rules.json' with { type: 'json' };
import { androidProblems, withoutLocationProblems } from '../native-privacy/android.mjs';
import { classesBefore, classesIn, filesIn, pageSizeOf } from '../native-privacy/bytes.mjs';

/** The smallest piece of Android code with these names in it. Only the first ones are classes of its own. */
function dex(own: string[], mentioned: string[]): Buffer {
  const names = [...own, ...mentioned];
  const strings = 0x70;
  const types = strings + names.length * 4;
  const classes = types + names.length * 4;
  const texts = names.map((name) =>
    Buffer.concat([
      Buffer.from(name.length < 128 ? [name.length] : [(name.length & 127) | 128, name.length >> 7]),
      Buffer.from(`${name}\0`),
    ]),
  );
  const head = Buffer.alloc(classes + own.length * 32);
  head.writeUInt32LE(strings, 0x3c);
  head.writeUInt32LE(types, 0x44);
  head.writeUInt32LE(own.length, 0x60);
  head.writeUInt32LE(classes, 0x64);
  let place = head.length;
  for (const [i, text] of texts.entries()) {
    head.writeUInt32LE(place, strings + i * 4);
    head.writeUInt32LE(i, types + i * 4);
    if (i < own.length) head.writeUInt32LE(i, classes + i * 32);
    place += text.length;
  }
  return Buffer.concat([head, ...texts]);
}

describe('the classes of the Android app', () => {
  const long = `Lexpo/modules/${'camera/'.repeat(20)}View;`;
  const code = dex(['La;', long], ['Lcom/google/mlkit/vision/Scanner;']);

  it('are those that it contains, not those that it mentions', () => {
    expect(classesIn(code)).toEqual(['La;', long]);
    expect(classesIn(dex([], ['Lcom/google/mlkit/vision/Scanner;']))).toEqual([]);
  });

  it('are found although R8 has given them short names', () => {
    const list = [
      '# compiler: R8',
      'com.google.mlkit.vision.Scanner -> a:',
      '    1:1:void <init>():20:20 -> <init>',
      'expo.modules.camera.View -> expo.modules.camera.View:',
    ].join('\n');
    expect(classesBefore(list)).toEqual(['Lcom/google/mlkit/vision/Scanner;', 'Lexpo/modules/camera/View;']);
  });
});

/** A library as the phone sees it: a head, and one line for every part. Kind 1 is loaded into the memory. */
function library(parts: { kind: number; page: number }[], bits = 64): Buffer {
  const LINE = 56;
  const bytes = Buffer.alloc(64 + parts.length * LINE);
  bytes.write('\x7fELF', 'latin1');
  bytes[4] = bits / 32;
  bytes.writeBigUInt64LE(64n, 32);
  bytes.writeUInt16LE(LINE, 54);
  bytes.writeUInt16LE(parts.length, 56);
  for (const [i, { kind, page }] of parts.entries()) {
    bytes.writeUInt32LE(kind, 64 + i * LINE);
    bytes.writeBigUInt64LE(BigInt(page), 64 + i * LINE + 48);
  }
  return bytes;
}

describe('the memory pages for which a library was made', () => {
  const [LOADED, OTHER] = [1, 2];

  it('are the smallest ones of all parts that are loaded', () => {
    const good = [
      { kind: LOADED, page: 16384 },
      { kind: OTHER, page: 8 },
      { kind: LOADED, page: 65536 },
    ];
    expect(pageSizeOf(library(good))).toBe(16384);
    expect(pageSizeOf(library([...good, { kind: LOADED, page: 4096 }]))).toBe(4096);
  });

  it('are none when it is no library for 64 bit, or when nothing of it is loaded', () => {
    expect(pageSizeOf(library([{ kind: LOADED, page: 16384 }], 32))).toBe(0);
    expect(pageSizeOf(library([{ kind: OTHER, page: 16384 }]))).toBe(0);
    expect(pageSizeOf(Buffer.from('this is no library'))).toBe(0);
    expect(pageSizeOf(Buffer.alloc(200))).toBe(0);
  });
});

/** A package as the build tools make it. gap: empty bytes that move the content to a better place. */
function pack(files: { name: string; bytes: Buffer; packed?: boolean; gap?: number }[]): Buffer {
  const content: Buffer[] = [];
  const table: Buffer[] = [];
  let place = 0;
  for (const { name, bytes, packed = false, gap = 0 } of files) {
    const body = packed ? deflateRawSync(bytes) : bytes;
    const head = Buffer.alloc(30 + name.length + gap);
    head.writeUInt16LE(name.length, 26);
    head.writeUInt16LE(gap, 28);
    const line = Buffer.alloc(46 + name.length);
    line.writeUInt16LE(packed ? 8 : 0, 10);
    line.writeUInt32LE(body.length, 20);
    line.writeUInt16LE(name.length, 28);
    line.writeUInt32LE(place, 42);
    line.write(name, 46);
    content.push(head, body);
    table.push(line);
    place += head.length + body.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(place, 16);
  return Buffer.concat([...content, ...table, end]);
}

describe('the files of a package', () => {
  it('come out as they went in, and say where they begin when nothing has to be unpacked', () => {
    const [script, code] = [Buffer.from('the game '.repeat(50)), library([{ kind: 1, page: 16384 }])];
    const name = 'lib/arm64-v8a/libgame.so';
    const files = filesIn(
      pack([
        { name: 'assets/index.android.bundle', bytes: script, packed: true },
        { name, bytes: code, gap: 100 },
      ]),
    );
    expect([...files.keys()]).toEqual(['assets/index.android.bundle', name]);
    expect(files.get('assets/index.android.bundle')?.place).toBeNull();
    expect(files.get('assets/index.android.bundle')?.read().equals(script)).toBe(true);
    const packedLength = deflateRawSync(script).length;
    expect(files.get(name)?.place).toBe(
      30 + 'assets/index.android.bundle'.length + packedLength + 30 + name.length + 100,
    );
    expect(files.get(name)?.read().equals(code)).toBe(true);
  });

  it('are looked for in a package only', () => {
    expect(() => filesIn(Buffer.from('an error page and not a package'))).toThrow(/no package/);
  });
});

const ANDROID = 'http://schemas.android.com/apk/res/android';
const entry = (name: string, value: string) =>
  [
    '      E: meta-data (line=31)',
    `        A: ${ANDROID}:name(0x01010003)="${name}" (Raw: "${name}")`,
    `        A: ${ANDROID}:value(0x01010024)=${value}`,
  ].join('\n');
const AR = entry('com.google.ar.core', '"optional" (Raw: "optional")');
const QUIET = entry('com.reactvision.ViroTelemetryEnabled', 'false');
const LINK = `            A: ${ANDROID}:scheme(0x01010027)="mirabrilla" (Raw: "mirabrilla")`;
/** Words of aapt2 2.20, cut to what matters. The game also looks for the AR service among the other apps, and that says nothing about being needed. */
const MANIFEST = [
  '    E: queries (line=27)',
  '      E: package (line=28)',
  `        A: ${ANDROID}:name(0x01010003)="com.google.ar.core" (Raw: "com.google.ar.core")`,
  '    E: application (line=30)',
  `      A: ${ANDROID}:allowBackup(0x01010280)=false`,
  `      A: ${ANDROID}:dataExtractionRules(0x0101063e)=@0x7f140001`,
  AR,
  QUIET,
  '          E: data (line=60)',
  LINK,
].join('\n');
const BADGING = [
  "package: name='com.example.mirabrilla' versionCode='1' versionName='0.1.0' compileSdkVersion='36'",
  "minSdkVersion:'26'",
  "targetSdkVersion:'36'",
  "uses-library-not-required:'androidx.window.sidecar'",
  "feature-group: label=''",
  "  uses-gl-es: '0x30000'",
  "  uses-feature-not-required: name='android.hardware.camera'",
  "  uses-feature-not-required: name='android.hardware.sensor.gyroscope'",
  "  uses-feature: name='android.hardware.faketouch'",
  "  uses-implied-feature: name='android.hardware.faketouch' reason='default feature for all apps'",
  "  uses-feature: name='android.hardware.screen.portrait'",
  "supports-screens: 'small' 'normal' 'large' 'xlarge'",
].join('\n');
const permissions = (...names: string[]) =>
  ['package: com.example.mirabrilla', ...names.map((n) => `uses-permission: name='${n}'`)].join('\n');

const CLEAN = {
  permissions: permissions(
    'android.permission.CAMERA',
    'com.example.mirabrilla.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',
  ),
  manifest: MANIFEST,
  badging: BADGING,
  classes: 'Lcom/facebook/react/bridge/ReactContext;',
  code: 'dex 035 Lcom/facebook/react/bridge/ReactContext; ExpoAudio ExpoAudioLockScreenSession_',
  script: 'the whole game, getInitialURL',
  libraries: [{ name: 'lib/arm64-v8a/libgame.so', align: 16384, place: 32768 as number | null }],
};
const check = (change: Partial<{ [Key in keyof typeof CLEAN]: (typeof CLEAN)[Key] | null }> = {}): string[] =>
  androidProblems({ ...CLEAN, ...change }, rules, { link: 'mirabrilla' });

/** What is wrong, without what to do about it. */
const wrongIn = (problems: string[]) => problems.map((problem) => problem.split(':')[0]);

describe('the check of the finished Android app', () => {
  it('accepts what was decided, and the private permission that Android adds to every app', () => {
    expect(check()).toEqual([]);
  });

  it('refuses microphone, gallery, advertising id and background location', () => {
    const silent = [
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_MEDIA_IMAGES',
      'com.google.android.gms.permission.AD_ID',
      'android.permission.ACCESS_BACKGROUND_LOCATION',
    ];
    const problems = check({ permissions: permissions(...silent) });
    expect(wrongIn(problems)).toEqual(silent.map((name) => `asks for ${name}`));
  });

  it('finds trackers in the manifest and in the code', () => {
    const declared = check({ manifest: `${MANIFEST}\nandroid:name="com.google.firebase.analytics.Something"` });
    expect(wrongIn(declared)).toEqual(['declares com.google.firebase.analytics']);
    const alsoWith = (name: string) => wrongIn(check({ classes: `${CLEAN.classes}\n${name}` }));
    expect(alsoWith('Lcom/appsflyer/Tracker;')).toEqual(['contains com.appsflyer']);
    expect(alsoWith('Lcom/google/mlkit/vision/Scanner;')).toEqual(['contains com.google.mlkit']);
  });

  it('refuses a sound library that was built without our repair: every click would take the headphones for itself', () => {
    expect(check({ code: `${CLEAN.code} ExpoAudioBasicMediaSession_` })).toEqual([
      expect.stringMatching(/^contains "ExpoAudioBasicMediaSession_", .*plugins\/repair-sound\.gradle/),
    ]);
  });

  it('refuses the usage report of the AR library, also when nobody mentioned it', () => {
    for (const manifest of [MANIFEST.replace(QUIET, ''), MANIFEST.replace(QUIET, QUIET.replace('false', 'true'))]) {
      const problems = check({ manifest });
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain('does not switch off com.reactvision.ViroTelemetryEnabled');
    }
  });

  it('refuses cloud backups of a child’s data, open connections and a build for programmers', () => {
    const manifest = [
      MANIFEST.replace('allowBackup(0x01010280)=false', 'allowBackup(0x01010280)=true'),
      `A: ${ANDROID}:usesCleartextTraffic(0x010104ec)=true`,
      `A: ${ANDROID}:debuggable(0x0101000f)=true`,
    ].join('\n');
    expect(wrongIn(check({ manifest }))).toEqual([
      'lets the system copy its data to a cloud backup',
      'allows connections without encryption',
      'can be debugged',
    ]);
  });

  it('refuses copies in a cloud or on the next phone when nobody forbids them, because the system makes them then', () => {
    const without = (word: string) => MANIFEST.replace(new RegExp(`.*${word}.*\\n`), '');
    expect(wrongIn(check({ manifest: without('allowBackup') }))).toEqual([
      'lets the system copy its data to a cloud backup',
    ]);
    expect(wrongIn(check({ manifest: without('dataExtractionRules') }))).toEqual([
      'lets Android 12 copy its data to another phone',
    ]);
  });

  it('refuses rules for connections that a library brings along: they win against our word', () => {
    const manifest = [
      `${MANIFEST}\nA: ${ANDROID}:usesCleartextTraffic(0x010104ec)=false`,
      `A: ${ANDROID}:networkSecurityConfig(0x01010527)=@0x7f140002`,
    ].join('\n');
    expect(wrongIn(check({ manifest }))).toEqual([
      'has rules of its own for connections (networkSecurityConfig), and with them usesCleartextTraffic counts no more',
    ]);
  });

  it('refuses a camera that is required, and everything else that hides the game from simple phones', () => {
    for (const name of ['android.hardware.camera', 'android.hardware.sensor.gyroscope', 'android.hardware.telephony']) {
      const badging = `${BADGING.replace(`-not-required: name='${name}'`, '')}\n  uses-feature: name='${name}'`;
      const problems = check({ badging });
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(`needs ${name}, so phones without it do not find the game`);
      expect(problems[0]).toContain('NOT_NEEDED in apps/mobile/plugins/family-game.ts');
    }
  });

  it('refuses a camera that the system concludes from a permission in its newer form', () => {
    const badging = `${BADGING}\n  uses-feature-sdk-23: name='android.hardware.camera'`;
    expect(check({ badging }).join()).toContain('needs android.hardware.camera, so phones without it');
  });

  it.each([
    "uses-library:'com.example.only.on.some.phones'",
    "uses-native-library:'libOpenCL.so'",
    "uses-configuration: reqHardKeyboard='-1'",
    "compatible-screens:'400/320'",
    "supports-gl-texture:'GL_KHR_texture_compression_astc_ldr'",
    "supports-screens: 'normal' 'large' 'xlarge'",
    "maxSdkVersion:'35'",
  ])('refuses an app that is only for some phones: %s', (line) => {
    const problems = check({ badging: `${BADGING.replace(/^supports-screens.*$/m, '')}\n${line}` });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(`is not for every phone (${line}), and the others do not find it`);
  });

  it('refuses the AR service of Google as something that a phone has to have, also when nobody said otherwise', () => {
    for (const line of [
      '',
      entry('com.google.ar.core', '"required" (Raw: "required")'),
      `${AR}\n${AR.replaceAll('optional', 'required')}`,
    ]) {
      const problems = check({ manifest: MANIFEST.replace(AR, line) });
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain('does not call com.google.ar.core optional');
    }
  });

  it('knows for which versions of Android the game was made, in the words of old and new build tools', () => {
    expect(check({ badging: BADGING.replace('minSdkVersion', 'sdkVersion') })).toEqual([]);
    const wrong = (from: string, to: string) => check({ badging: BADGING.replace(from, to) }).join();
    expect(wrong("minSdkVersion:'26'", "minSdkVersion:'29'")).toContain('starts from API level 29 instead of 26');
    expect(wrong("minSdkVersion:'26'", "sdkVersion:'24'")).toContain('starts from API level 24 instead of 26');
    expect(wrong("targetSdkVersion:'36'", "targetSdkVersion:'35'")).toContain('is made for API level 35 instead of 36');
    expect(wrong("minSdkVersion:'26'", '')).toContain('starts from API level (nothing)');
  });

  it('wants exactly the OpenGL that the 3D world needs', () => {
    for (const [line, version] of [
      ["uses-gl-es: '0x30002'", '3.2'],
      ["uses-gl-es: '0x20000'", '2.0'],
      ['', '0.0'],
    ])
      expect(check({ badging: BADGING.replace("uses-gl-es: '0x30000'", line ?? '') }).join()).toContain(
        `needs OpenGL ES ${version} instead of 3.0`,
      );
  });

  it('refuses libraries that newer phones cannot load', () => {
    const [good] = CLEAN.libraries;
    const small = { name: 'lib/arm64-v8a/libold.so', align: 4096, place: null };
    const crooked = { name: 'lib/arm64-v8a/libcrooked.so', align: 16384, place: 4096 };
    const packed = { name: 'lib/arm64-v8a/libpacked.so', align: 65536, place: null };
    expect(check({ libraries: [good!, packed] })).toEqual([]);
    const problems = check({ libraries: [good!, small, crooked, packed] });
    expect(problems).toHaveLength(2);
    expect(problems[0]).toContain('contains lib/arm64-v8a/libold.so for memory pages of 4096 instead of 16384 bytes');
    expect(problems[1]).toContain('keeps lib/arm64-v8a/libcrooked.so at a place that is no multiple of 16384 bytes');
    expect(check({ libraries: [] }).join()).toContain('contains no libraries for processors of 64 bit');
  });

  it('refuses a bundle with the switches of our tests or the pretend shop, and an app without its game', () => {
    expect(check({ script: 'xx__gamexx' }).join()).toContain('contains "__game", the switches with which our tests');
    expect(check({ script: 'sandbox.payments' }).join()).toContain('contains "sandbox.payments", the pretend shop');
    for (const script of [null, ''])
      expect(check({ script }).join()).toContain('assets/index.android.bundle is missing');
  });

  it('says so when it cannot read an app any more, and does not call it clean', () => {
    const newWords = CLEAN.permissions.replaceAll("name='", "called='");
    expect(wrongIn(check({ permissions: newWords }))).toEqual(['asks for nothing at all, and that cannot be']);
    expect(check({ classes: 'La/b;' }).join()).toContain('shows no Lcom/facebook/react/bridge/ in its classes');
    expect(check({ code: '' }).join()).toContain('shows no Lcom/facebook/react/bridge/ in the texts of its code');
    expect(check({ script: 'packed in a new way' }).join()).toContain('shows no getInitialURL in assets/index.android');
  });

  it('refuses an app that does not open our own links', () => {
    for (const line of ['', LINK.replaceAll('mirabrilla', 'mirabrilla-dev')])
      expect(check({ manifest: MANIFEST.replace(LINK, line) }).join()).toContain('does not open mirabrilla:// links');
  });
});

const root = fileURLToPath(new URL('../../', import.meta.url));

describe('a build with LOCATION=off', () => {
  const merged = (...names: string[]) =>
    [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.example.mirabrilla" >',
      '    <!-- <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" /> -->',
      ...names.map((name) => `    <uses-permission\n        android:name="${name}" />`),
      '    <uses-permission-sdk-23 android:name="android.permission.ACTIVITY_RECOGNITION" />',
      '</manifest>',
    ].join('\n');
  const folder = mkdtempSync(join(tmpdir(), 'native-privacy-'));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  it('asks for no position', () => {
    expect(withoutLocationProblems(merged('android.permission.CAMERA'), rules)).toEqual([]);
    for (const name of ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION'])
      expect(withoutLocationProblems(merged(`android.permission.${name}`), rules)).toEqual([
        `asks for android.permission.${name} although LOCATION=off`,
      ]);
  });

  it('asks for nothing else that nobody has decided on, and is not judged by an empty manifest', () => {
    expect(withoutLocationProblems(merged('android.permission.RECORD_AUDIO'), rules)).toHaveLength(1);
    expect(withoutLocationProblems('<manifest></manifest>', rules)).toHaveLength(1);
    expect(withoutLocationProblems('', rules)).toHaveLength(1);
  });

  it('stops the build when it does, and also when the command does not know where to look', () => {
    const run = (...options: string[]): { code: number; said: string } => {
      try {
        const said = execFileSync(process.execPath, [join(root, 'tools/native-privacy.mjs'), ...options], {
          encoding: 'utf8',
          stdio: 'pipe',
          env: { ...process.env, ANDROID_HOME: '' },
        });
        return { code: 0, said };
      } catch (error) {
        const { status, stdout, stderr } = error as { status: number; stdout: string; stderr: string };
        return { code: status, said: stdout + stderr };
      }
    };
    const file = join(folder, 'AndroidManifest.xml');
    writeFileSync(file, merged('android.permission.CAMERA'));
    expect(run(`--manifest=${file}`)).toEqual({ code: 0, said: expect.stringContaining('It asks for no position.') });
    writeFileSync(file, merged('android.permission.ACCESS_FINE_LOCATION'));
    const refused = run(`--manifest=${file}`);
    expect(refused.code).toBe(1);
    expect(refused.said).toContain(
      '::error::The app asks for android.permission.ACCESS_FINE_LOCATION although LOCATION=off.',
    );
    for (const options of [[], ['--manifest='], [`--manifest=${file}`, '--app=']]) {
      const lost = run(...options);
      expect(lost.code).toBe(1);
      expect(lost.said).toContain('Needs a path');
    }
    // with the names that R8 has made short nothing forbidden would be found, and it would be called clean
    for (const options of [['--apk=app-release.apk'], ['--apk=app-release.apk', '--mapping=']]) {
      const blind = run(...options);
      expect(blind.code).toBe(1);
      expect(blind.said).toContain('--apk needs --mapping, too');
    }
    expect(run('--apk=app-release.apk', '--mapping=mapping.txt').said).toContain('Needs ANDROID_HOME, the folder of');
  });
});
