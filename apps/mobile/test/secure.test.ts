/**
 * The vault of the phone has bad moments: a keystore that is busy, a Keychain behind a screen that is just being locked. Whoever takes such a moment
 * for "there is nothing" signs a family out and lets somebody wait again where a parent wants nobody to wait.
 */
import type { SessionInfo } from '@game/core';
import { dayKey } from '@game/core';
import { packsFor } from '@game/globe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Services } from '../src/contracts/services.ts';
import { createSessionVault } from '../src/services/session-vault.ts';
import { SECURE } from '../src/services/shared/keys.ts';
import { createDeviceStore } from '../src/state/device.ts';
import { createRegions } from '../src/state/regions.ts';
import { Phone } from './support/phone.ts';

const keystore = vi.hoisted(() => ({
  items: new Map<string, string>(),
  /** So many times the phone will still refuse this key. */
  refuses: new Map<string, number>(),
}));
vi.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
  async getItemAsync(key: string) {
    const left = keystore.refuses.get(key) ?? 0;
    keystore.refuses.set(key, left - 1);
    if (left > 0) throw new Error(`Could not decrypt the value for key '${key}'`);
    return keystore.items.get(key) ?? null;
  },
  setItemAsync: async (key: string, value: string) => void keystore.items.set(key, value),
  deleteItemAsync: async (key: string) => void keystore.items.delete(key),
}));
// the rest of an iPhone, as far as the device number and the proofs need it
vi.mock('react-native', () => ({ Platform: { OS: 'ios', Version: '18.0' }, Linking: {} }));
vi.mock('@expo/app-integrity', () => ({
  isSupported: true,
  generateAssertionAsync: async () => 'signed by the phone',
}));
vi.mock('expo', () => ({ requireOptionalNativeModule: () => null }));
vi.mock('expo-crypto', () => ({ randomUUID: () => 'a new number' }));
vi.mock('@reactvision/react-viro', () => ({ isARSupportedOnDevice: vi.fn() }));
vi.mock('expo-application', () => ({ nativeApplicationVersion: '1.0.0' }));
vi.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: vi.fn(), deactivateKeepAwake: vi.fn() }));
vi.mock('expo-local-authentication', () => ({ SecurityLevel: { NONE: 0 } }));
vi.mock('expo-localization', () => ({ getLocales: () => [] }));
vi.mock('expo-media-library', () => ({ Asset: {} }));
vi.mock('expo-sharing', () => ({ isAvailableAsync: vi.fn(), shareAsync: vi.fn() }));
vi.mock('../src/services/phone/files.ts', () => ({ copyToChosenFolder: vi.fn(), pictureType: () => 'image/jpeg' }));
vi.mock('../src/services/phone/battery.ts', () => ({
  onBattery: () => () => undefined,
  onLowPower: () => () => undefined,
}));
// a finished app: real proofs
vi.stubGlobal('__DEV__', false);

const { secure } = await import('../src/services/phone/secure.ts');
const { createDevice } = await import('../src/services/phone/device.ts');
const { createIntegrity } = await import('../src/services/phone/integrity.ts');

const GLOBE = { center: { lat: 48.2, lng: 11.6 }, radiusM: 800, salt: 'c2FsdHNhbHRzYWx0c2FsdA' };
const FAMILY: SessionInfo = {
  token: 'token',
  secret: 'signing-secret',
  expiresAt: Date.UTC(2027, 11, 30),
  playerId: 'child',
  role: 'kid',
};
/** Longer than the phone is given to think again. */
const refuse = (key: string, times = 99): void => void keystore.refuses.set(key, times);

/** With all the pauses that the vault makes. */
async function patiently<T>(job: Promise<T>): Promise<T> {
  job.catch(() => undefined);
  await vi.advanceTimersByTimeAsync(5_000);
  return job;
}

beforeEach(() => {
  vi.useFakeTimers();
  keystore.items.clear();
  keystore.refuses.clear();
});
afterEach(() => vi.useRealTimers());

describe('the vault of the phone', () => {
  it('asks again when the phone refuses a key for a moment', async () => {
    await secure.set('key', 'value');
    refuse('key', 2);
    expect(await patiently(secure.get('key'))).toBe('value');
    expect(await secure.get('nothing')).toBeNull();
  });

  it('says so when the phone goes on refusing, and throws nothing away', async () => {
    await secure.set('key', 'value');
    refuse('key');
    await expect(patiently(secure.get('key'))).rejects.toThrow('Could not decrypt');
    keystore.refuses.clear();
    expect(await secure.get('key')).toBe('value');
  });
});

describe('a bad moment of the phone', () => {
  let phone: Phone;
  let circles: number;

  /** The app starts: who is signed in, where the globe stands, and how many places are taken out of its map. */
  async function start(): Promise<{ who: string | null; globe: boolean; circles: number }> {
    const device = open();
    circles = 0;
    const who = await createSessionVault(() => secure).load();
    await device.open();
    if (device.store.getState().globe) await device.loadRegions();
    return { who: who?.playerId ?? null, globe: device.store.getState().globe !== null, circles };
  }
  function open() {
    const device = createDeviceStore({
      services: {
        local: phone.local,
        secure,
        clock: { now: () => phone.time.now, tz: () => 0 },
        audio: { setVolumes: () => undefined } as unknown as Services['audio'],
        haptics: { enable: () => undefined } as unknown as Services['haptics'],
        device: { locales: () => ['en'], confirmGrownUp: async () => true } as unknown as Services['device'],
      },
      game: phone.game.store,
      regions: createRegions({
        local: () => phone.local,
        net: () => phone.server.net,
        secure: () => secure,
        today: () => dayKey({ now: phone.time.now, tz: 0 }),
      }),
      isKid: () => false,
      random: (n) => new Uint8Array(n),
      speak: () => undefined,
    });
    device.onMap((_, packs) => {
      circles = packs.flatMap(({ quiet = [] }) => quiet).length;
    });
    return device;
  }
  const ALL = { who: 'child', globe: true, circles: 1 };

  beforeEach(async () => {
    phone = new Phone();
    for (const id of packsFor(GLOBE)) {
      const [, x, y] = id.split('/');
      await phone.local.set(`region/${x}/${y}`, { id, roads: [], parks: [], water: [], buildings: [], spots: [] });
    }
    await phone.game.open('en');
    phone.store.startGuest({ ageBand: 'adult' });
    await createSessionVault(() => secure).save(FAMILY);
    const device = open();
    await device.store.getState().askGrownUp('Place the globe');
    await device.store.getState().placeGlobe(GLOBE);
    await device.store.getState().keepQuiet({ x: 120, y: -80 });
    expect(await start()).toEqual(ALL);
  });

  it.each([SECURE.session, SECURE.globe, SECURE.quiet])('while it reads "%s" changes nothing', async (key) => {
    refuse(key, 1);
    expect(await patiently(start())).toEqual(ALL);
    expect(await start()).toEqual(ALL);
  });

  it.each([SECURE.session, SECURE.globe, SECURE.quiet])('that lasts for a whole start costs no "%s"', async (key) => {
    refuse(key);
    await patiently(start()).catch(() => undefined);
    keystore.refuses.clear();
    expect(await start()).toEqual(ALL);
  });
});

describe('what the app has made up itself is worth no trouble', () => {
  it('a phone that does not tell the name of its proof key asks without a proof, and registers another one when the server wants it', async () => {
    const { prove } = createIntegrity(secure);
    await secure.set(SECURE.proofKey, 'key');
    expect(await prove(new Uint8Array(32))).toEqual({
      kind: 'appattest',
      keyId: 'key',
      assertion: 'signed by the phone',
    });
    refuse(SECURE.proofKey);
    expect(await patiently(prove(new Uint8Array(32)))).toBeNull();
  });

  it('a phone that does not tell its number gets a new one, so that a family can always sign in', async () => {
    await secure.set(SECURE.deviceId, 'the old number');
    expect(await createDevice(secure).id()).toBe('the old number');
    refuse(SECURE.deviceId);
    expect(await patiently(createDevice(secure).id())).toBe('a new number');
    keystore.refuses.clear();
    expect(await createDevice(secure).id()).toBe('a new number');
  });
});
