/** The 3D engine copies every model before it reads it, and forgets the copy. Nobody else throws them away, and they can show the streets around a home. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const phone = vi.hoisted(() => ({
  os: '',
  /** Path of a file and when it was written. */
  files: new Map<string, number>(),
  /** Where Android keeps the files of this app. */
  own: '',
  hear: (_state: string): void => {},
}));
vi.mock('react-native', () => ({
  Platform: {
    get OS() {
      return phone.os;
    },
  },
  AppState: { addEventListener: (_: string, hear: typeof phone.hear) => void (phone.hear = hear) },
}));
vi.mock('expo-file-system', () => {
  class File {
    constructor(readonly path: string) {}
    get name() {
      return this.path.slice(this.path.lastIndexOf('/') + 1);
    }
    get lastModified() {
      return phone.files.get(this.path) ?? null;
    }
    delete() {
      if (!phone.files.delete(this.path)) throw new Error('There is no such file');
    }
  }
  class Directory {
    readonly path: string;
    constructor(...parts: (string | Directory)[]) {
      this.path = parts.map((part) => (typeof part === 'string' ? part : part.path)).join('/');
    }
    get parentDirectory() {
      return new Directory(this.path.slice(0, this.path.lastIndexOf('/')));
    }
    list() {
      const inside = [...phone.files.keys()].filter((path) => path.startsWith(`${this.path}/`));
      if (!inside.length) throw new Error('There is no such folder');
      const names = new Set(inside.map((path) => path.slice(this.path.length + 1).split('/')[0]!));
      return [...names].map((name) => {
        const path = `${this.path}/${name}`;
        return phone.files.has(path) ? new File(path) : new Directory(path);
      });
    }
  }
  return {
    File,
    Directory,
    Paths: {
      get cache() {
        return new Directory(phone.os === 'ios' ? '/app/Library/Caches' : '/app/cache');
      },
      get document() {
        return Object.assign(new Directory(phone.own), { uri: phone.own });
      },
    },
  };
});

const MINUTE = 60_000;
const COPIES = {
  // as the emulator has written them (30 December 2026)
  android: ['/app/cache/Viro8153692812732871993tmp', '/app/cache/Viro7795846323637797535tmp'],
  // NSProcessInfo.globallyUniqueString, then the name of our own file
  ios: [
    '/app/tmp/6C1D3E7E-4B7B-4F5E-8F4C-9D6B9B5B9D8E-1421-000001D8D5E5A1B5_map-1k2j-r0.x7.glb',
    '/app/tmp/0F1E2D3C-4B5A-4968-8776-655443322110-1421-000001D8D5F0C0DE_winkatato.glb',
  ],
};
const OURS = [
  '/app/cache/ExponentAsset-144d7c5963216b27f5f7f7d960ff081c.glb',
  '/app/cache/made/map-1k2j-r0.x7.glb',
  '/app/Library/Caches/packs/winkatato.glb',
  '/app/tmp/CFNetworkDownload_8Zt1xk.tmp',
  '/app/tmp/photo_of_the_family.jpg',
];

describe.each(['android', 'ios'] as const)('the copies of the 3D engine on %s', (os) => {
  const [walked, drawn] = COPIES[os] as [string, string];
  const left = (): string[] => [walked, drawn].filter((path) => phone.files.has(path));

  beforeEach(async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 30) });
    vi.resetModules();
    phone.os = os;
    phone.files.clear();
    for (const path of [walked, ...OURS]) phone.files.set(path, Date.now() - 2 * MINUTE);
    const { keepSwept } = await import('../src/services/phone/leftovers.ts');
    keepSwept();
  });
  afterEach(() => {
    vi.useRealTimers();
    for (const path of OURS) expect(phone.files.has(path), path).toBe(true);
  });

  it('that were there after a crash go away a moment after the start', () => {
    expect(left()).toEqual([walked]);
    vi.advanceTimersByTime(MINUTE);
    expect(left()).toEqual([]);
  });

  it('go away when the app leaves the front, but not while somebody may still read them', async () => {
    phone.files.set(drawn, Date.now() - 10_000);
    phone.hear('inactive');
    await Promise.resolve();
    expect(left()).toEqual([walked, drawn]);
    phone.hear('background');
    // whoever else hears of it saves first
    expect(left()).toEqual([walked, drawn]);
    await Promise.resolve();
    expect(left()).toEqual([drawn]);
  });

  it('go away during a long walk, too, and when the clock of the phone was wrong', () => {
    vi.advanceTimersByTime(MINUTE);
    phone.files.set(walked, Date.now());
    phone.files.set(drawn, Date.now() + 900 * 24 * 60 * MINUTE);
    vi.advanceTimersByTime(10 * MINUTE);
    expect(left()).toEqual([]);
  });

  it('go away at once when the phone has no room left', async () => {
    const { noRoom } = await import('../src/services/shared/room-left.ts');
    phone.files.set(drawn, Date.now() - 10_000);
    noRoom.emit(1);
    expect(left()).toEqual([drawn]);
  });

  it('do no harm when the folder cannot be read', async () => {
    phone.files.clear();
    phone.hear('background');
    await Promise.resolve();
    expect(() => vi.advanceTimersByTime(20 * MINUTE)).not.toThrow();
    for (const path of OURS) phone.files.set(path, 0);
  });
});

describe('a photo of the own room whose app has died before it was picked up', () => {
  const start = async (os: string, own: string, path: string, age: number): Promise<void> => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 30) });
    vi.resetModules();
    phone.os = os;
    phone.own = own;
    phone.files.clear();
    phone.files.set(path, Date.now() - age);
    const { keepSwept } = await import('../src/services/phone/leftovers.ts');
    keepSwept();
    vi.advanceTimersByTime(15_000);
  };
  afterEach(() => void vi.useRealTimers());

  it.each([
    ['ios', '', '/app/tmp/viro_media/stage-room.png'],
    [
      'android',
      'file:///data/user/0/a.game/files',
      'file:///storage/emulated/0/Android/data/a.game/files/Pictures/stage-room.jpg',
    ],
    // the second person on a tablet of the family
    [
      'android',
      'file:///data/user/10/a.game/files',
      'file:///storage/emulated/10/Android/data/a.game/files/Pictures/stage-room.jpg',
    ],
    [
      'android',
      'file:///data/data/a.game/files',
      'file:///storage/emulated/0/Android/data/a.game/files/Pictures/stage-room.jpg',
    ],
    // a phone without the folder for pictures
    ['android', 'file:///data/user/0/a.game/files', 'file:///data/user/0/a.game/files/stage-room.jpg'],
  ])('is gone after the next start, however soon that is: %s %s', async (os, own, path) => {
    await start(os, own, path, 2_000);
    expect([...phone.files.keys()]).toEqual([]);
  });

  it('but the one that is being made at this moment stays until it is picked up', async () => {
    const path = '/app/tmp/viro_media/stage-room.png';
    await start('ios', '', path, -14_000);
    expect([...phone.files.keys()]).toEqual([path]);
  });

  it('and no other picture is touched', async () => {
    const path = 'file:///storage/emulated/0/Android/data/a.game/files/Pictures/our-stage-room.jpg';
    await start('android', 'file:///data/user/0/a.game/files', path, 900_000);
    expect([...phone.files.keys()]).toEqual([path]);
  });
});
