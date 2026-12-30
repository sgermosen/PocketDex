import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { alone } from '../alone.mjs';
import { asText, nobodyCame, onePhone, PHONES, readLog, wish, wishesIn } from '../look.mjs';
import { dumped, fate, heard, troubles, whiteClock } from '../parade.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const TIME = '2026-12-30T02:55:12.1234567Z ';

describe('a look at a screen on a machine of GitHub', () => {
  it('is asked for in the message of a commit, between everything else that stands there', () => {
    const wanted = { name: 'album-mb1', files: 'album shop', titles: 'new|two "friends"' };
    const whole = { name: 'saga-mb2', files: 'saga', titles: '' };
    const message = ['Work in progress: T-040', wish(wanted), 'Look at all 368 Brumigos', wish(whole), 'Signed: me'];
    expect(wishesIn(message.join('\n\n'))).toEqual([wanted, whole]);
  });

  it('knows a machine that never came from one that somebody has stopped', () => {
    const busy = [
      'The job was not acquired by Runner of type hosted even after multiple attempts',
      'Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times.',
    ];
    expect(nobodyCame(busy.map((message) => ({ message })))).toBe(true);
    expect(nobodyCame([{ message: 'The job has exceeded the maximum execution time of 1h0m0s' }])).toBe(false);
    expect(nobodyCame([])).toBe(false);
  });

  it('takes nothing that could be a command or a path', () => {
    for (const files of ['../secrets', 'album;ls', '$(ls)', '-c', 'album -c other', 'album  shop', ''])
      expect(wishesIn(wish({ name: 'try', files, titles: '' }))).toEqual([]);
  });

  it('brings back what the tests said, and every picture byte for byte', () => {
    const picture = readFileSync(join(root, 'apps/mobile/assets/icon.png')).subarray(0, 20_000);
    const log = [
      '##[group]Run node tools/look.mjs',
      'LOOK BEGINS',
      '  \u001b[32m✓\u001b[39m  1 e2e/album.spec.ts:12:1 › new (3.2s)',
      'LOOK ENDS',
      asText('album/new.en.png', picture),
      asText('../../outside.png', picture),
      'Post job cleanup.',
    ]
      .join('\n')
      .split('\n')
      .map((line) => TIME + line)
      .join('\r\n');
    const { said, pictures } = readLog(log);
    expect(said).toBe('✓  1 e2e/album.spec.ts:12:1 › new (3.2s)');
    expect([...pictures.keys()]).toEqual(['album/new.en.png']);
    expect(pictures.get('album/new.en.png')?.equals(picture)).toBe(true);
  });

  it('finds its own part when one machine has played for two people', () => {
    const log = [
      'LOOK BEGINS web-album-1',
      '✘ new',
      'LOOK ENDS 1',
      asText('album/new.en.png', Buffer.from('one')),
      'LOOK BEGINS web-shop-2',
      '✓ empty',
      'LOOK ENDS 0',
      asText('shop/empty.en.png', Buffer.from('two')),
    ].join('\n');
    const album = readLog(log, 'web-album-1');
    expect([album.said, album.status, [...album.pictures.keys()]]).toEqual(['✘ new', 1, ['album/new.en.png']]);
    const shop = readLog(log, 'web-shop-2');
    expect([shop.said, shop.status, [...shop.pictures.keys()]]).toEqual(['✓ empty', 0, ['shop/empty.en.png']]);
  });

  it('shows a phone everything that anybody has asked for', () => {
    const titles = (kind: string, ...wishes: { name: string; files: string; titles: string }[]) =>
      execFileSync('node', ['tools/look.mjs', '--titles', kind], {
        cwd: root,
        encoding: 'utf8',
        env: { ...process.env, MESSAGES: JSON.stringify(wishes.map((one) => wish(one))) },
      }).trim();
    const garden = { name: 'phone-1', files: 'phone', titles: 'garden|title' };
    const games = { name: 'phone-2', files: 'phone', titles: 'game-' };
    const browser = { name: 'web-album-3', files: 'album', titles: 'new' };
    expect(titles('phone', garden, browser, games)).toBe('garden|title|game-');
    expect(titles('phone', garden, { ...games, titles: '' })).toBe('');
  });

  it('gives a phone the largest letters when everybody who asked for it wants them', () => {
    const settings = { name: 'phone-1', files: 'phone', titles: 'large letters: settings|credits' };
    const garden = { name: 'phone-2', files: 'phone', titles: 'garden' };
    expect(onePhone([settings])).toEqual({ titles: 'settings|credits', way: 'large letters', waits: [] });
    expect(onePhone([garden])).toEqual({ titles: 'garden', way: '', waits: [] });
    // one phone has one size for everybody, and whoever is left out hears about it
    expect(onePhone([settings, garden])).toEqual({
      titles: 'settings|credits|garden',
      way: '',
      waits: ['phone-1'],
    });
    expect(onePhone([])).toEqual({ titles: '', way: '', waits: [] });
  });

  it('takes the 3D picture away when everybody wants to see what Skia draws', () => {
    const map = { name: 'phone-1', files: 'phone', titles: 'without 3D: place-map' };
    const games = { name: 'phone-2', files: 'phone', titles: 'without 3D: game' };
    const large = { name: 'phone-3', files: 'phone', titles: 'large letters: bag' };
    expect(onePhone([map, games])).toEqual({ titles: 'place-map|game', way: 'without 3D', waits: [] });
    expect(onePhone([map, large])).toEqual({ titles: 'place-map|bag', way: '', waits: ['phone-1', 'phone-3'] });
  });
});

describe('a look at the real app on an emulator', () => {
  it('finds the machine for its kind by the first word of its name, in the same words here and there', () => {
    const workflow = readFileSync(join(root, '.github/workflows/look.yml'), 'utf8');
    const jobs = workflow
      .slice(workflow.indexOf('\njobs:'))
      .split(/\n {2}(?=[a-z]+:\n)/)
      .slice(1);
    const [web, phone, iphone] = jobs;
    expect(jobs).toHaveLength(3);
    // the name of the job is what the sender waits for, the word in the condition is what it has written
    expect(web).toMatch(/^web:\n {4}name: Look web\n {4}if: .*'Look web-'\)/);
    expect(phone).toMatch(
      /^phone:\n {4}name: Look \$\{\{ matrix\.kind \}\}\n {4}if: .*'Look phone-'\).*'Look finger-'\)/,
    );
    expect(iphone).toMatch(/^iphone:\n {4}name: Look iphone\n {4}if: .*'Look iphone-'\)/);
    expect(Object.keys(PHONES)).toEqual(['phone', 'finger', 'iphone']);
  });

  it('takes the newest app, because the list of GitHub is not in the order of time', () => {
    const workflow = readFileSync(join(root, '.github/workflows/look.yml'), 'utf8');
    const asked = workflow.split('\n').filter((line) => line.includes('/actions/artifacts?name='));
    expect(asked).toHaveLength(2);
    for (const line of asked) expect(line).toContain('max_by(.created_at)');
  });

  it('leaves out what an emulator mumbles in between', () => {
    const log = [
      'LOOK BEGINS',
      '../../third_party/SwiftShader/src/Vulkan/VkPhysicalDevice.cpp:649 WARNING: UNSUPPORTED: curExtension->sType: 1000338000',
      'ERROR        | Timeout when waiting for the Qsri fence.',
      '✓ garden (32 s)',
      'LOOK ENDS',
    ];
    expect(readLog(log.join('\n')).said).toBe('✓ garden (32 s)');
  });

  it('hears what the app says about itself, and nothing else', () => {
    expect(heard('PARADE begins title-dark garden')).toEqual({ kind: 'begins', names: ['title-dark', 'garden'] });
    expect(heard('PARADE photo credits 31 s, on paper')).toEqual({
      kind: 'photo',
      name: 'credits',
      words: '31 s, on paper',
    });
    expect(heard("'PARADE stumbles garden no pot is free'")).toEqual({
      kind: 'stumbles',
      name: 'garden',
      words: 'no pot is free',
    });
    expect(heard('PARADE ends')).toEqual({ kind: 'ends' });
    expect(heard("'VRTMaterialManager lookup:', 'FOUND'")).toBeNull();
  });

  it('sees that nobody can read the clock of the phone on a page of paper', () => {
    const edge = (words: string) =>
      `  DisplayPolicy\n    mLastStatusBarAppearanceRegions=\n      ${words}\n    mSafeMode=false`;
    const white = 'AppearanceRegion{ bounds=[0,0][540,1200]}';
    expect(whiteClock(edge(white))).toBe(white);
    expect(whiteClock(edge('AppearanceRegion{LIGHT_STATUS_BARS bounds=[0,0][540,1200]}'))).toBeNull();
    expect(whiteClock('an older Android')).toBeNull();
  });

  it('collects complaints of the engine, each of them once', () => {
    const line = (at: string, address: string) =>
      `12-30 03:07:${at}.100  2931  2994 E Viro    : Unable to load texture ${address}`;
    const log = [line('01', '0x7f12'), '12-30 03:07:02.000  2931  2994 D skia    : fine', line('09', '0x7f99')].join(
      '\n',
    );
    expect(troubles(log)).toEqual(['2 × E Viro    : Unable to load texture 0x…']);
  });

  it('knows from the phone who has closed the app, or came to the front instead of it', () => {
    const app = 'com.example.mirabrilla';
    const killed = `12-30 03:33:49.100   601   640 I ActivityManager: Killing 2598:${app}/u0a201 (adj 0): stop com.google.android.gms`;
    const other =
      '12-30 03:33:48.400   601  1200 I ActivityTaskManager: START u0 {act=android.intent.action.MAIN cat=[HOME]}';
    const crash = '12-30 03:33:49.000  2598  2598 F libc    : Fatal signal 11 (SIGSEGV), code 1 in tid 2695 (GLThread)';
    expect(fate(killed, app, '2598')).toBe(killed);
    expect(fate(other, app, '2598')).toBe(other);
    expect(fate(crash, app, '2598')).toBe(crash);
    expect(fate(crash, app, '9999')).toBeNull();
    expect(
      fate(
        '12-30 03:33:49.100   601   640 I ActivityManager: Killing 77:com.android.chrome (adj 900): empty',
        app,
        '2598',
      ),
    ).toBeNull();
    expect(fate(`12-30 03:33:44.466  2598  2598 I Choreographer: Skipped 30 frames!`, app, '2598')).toBeNull();
  });

  it('finds in the log where the engine has crashed', () => {
    const from = '12-30 03:58:24.012  4711  4711 F DEBUG   : ';
    const frame = '#00 pc 00000000004c1a2c  /data/app/base.apk!libviro_renderer.so (VROGeometry::render+88)';
    expect(dumped(`${from}signal 11 (SIGSEGV), code 2 (SEGV_ACCERR), fault addr 0x75579d7b62ec`)).toContain(
      'signal 11',
    );
    expect(dumped(`${from}      ${frame}`)).toBe(frame);
    expect(dumped(`${from}    x0  0000000000000000  x1  00000075579d7b62`)).toBeNull();
    expect(dumped('12-30 03:58:24.012  2435  2541 I ReactNativeJS: signal 11')).toBeNull();
  });
});

describe('two saves in one folder', () => {
  const folder = mkdtempSync(join(tmpdir(), 'two-saves-'));
  const lock = join(folder, '.git', 'save-lock');
  execFileSync('git', ['init', '--quiet', folder]);
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  it('come one after the other, also when the first one fails', async () => {
    const order: string[] = [];
    const work = (name: string, fails = false) =>
      alone(folder, async () => {
        order.push(`${name} begins`);
        await new Promise((done) => setTimeout(done, 50));
        order.push(`${name} ends`);
        if (fails) throw new Error(name);
      });
    const both = await Promise.allSettled([work('first', true), work('second')]);
    expect(both.map((one) => one.status)).toEqual(['rejected', 'fulfilled']);
    expect(order).toEqual(['first begins', 'first ends', 'second begins', 'second ends']);
    expect(existsSync(lock)).toBe(false);
  });

  it('do not wait for one that was cut off', async () => {
    // no process has this number: Linux and macOS stop far below
    writeFileSync(lock, '2147483646');
    expect(await alone(folder, async () => 'saved')).toBe('saved');
  });
});
