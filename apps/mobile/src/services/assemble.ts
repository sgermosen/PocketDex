/** Puts the parts of a platform together: everything above the hardware is the same code on the phone and in the harness. */
import { config } from '../config.ts';
import type {
  AssetService,
  DeviceService,
  LocalStorage,
  SecureStorage,
  Services,
  Unsubscribe,
} from '../contracts/services.ts';
import type { PackFiles } from './assets/packs.ts';
import { createAssets } from './assets/service.ts';
import type { Attestation } from './net/attestation.ts';
import { createAttestation } from './net/attestation.ts';
import type { Fetch } from './net/client.ts';
import { createNet } from './net/client.ts';
import { isOurWord } from './net/our-words.ts';
import type { Socket } from './realtime/client.ts';
import { createRealtime } from './realtime/client.ts';
import type { SessionVault } from './session-vault.ts';
import { createSessionVault } from './session-vault.ts';
import type { Ahead } from './shared/clock.ts';

export interface Parts extends Omit<Services, 'net' | 'realtime' | 'assets' | 'audio'> {
  /** The server knows better what time it is. */
  correctClock?(ms: number): void;
  /** See createClock(). */
  notBefore?(time: number, atLeast?: number): void;
  aheadBy?(): Ahead;
  fetch: Fetch;
  socket(url: string): Socket;
  random(bytes: number): Uint8Array;
  packFiles: PackFiles;
  temporary: AssetService['temporary'];
  discard: AssetService['discard'];
  audio(sounds: (id: string) => ReturnType<AssetService['model']>[]): Services['audio'];
}

/** For the stores only. Screens never need these. */
export interface Backstage {
  vault: SessionVault;
  attestation: Attestation;
  random(bytes: number): Uint8Array;
  /** So late it was when something happened in the game: the clock of the phone may have lost days since. */
  notBefore(time: number, atLeast?: number): void;
  /** So much the server has put the time back since then. */
  aheadBy(): Ahead;
  onSignedOut(listener: () => void): Unsubscribe;
  /** Finds out which asset packs are already on the phone. */
  openAssets(): Promise<void>;
}

/** What must not outlive the moment for which it was made: a picture of the photo spot, of the stage or the real room, and everything about the family. */
const FOR_A_MOMENT = ['photo.jpg', 'stage-picture.jpg', 'family.json'];

const client = (device: DeviceService): string => `${device.platform}/${device.version}`;

export function assemble(parts: Parts): { services: Services; backstage: Backstage } {
  const { fetch, socket, random, packFiles, temporary, discard, audio, correctClock, notBefore, aheadBy, ...rest } =
    parts;
  const { clock, device, integrity } = rest;
  // looked up at call time, so that setServices() in a test reaches the inner parts too
  const secure = (): SecureStorage => services.secure;
  const local: LocalStorage = {
    get: (key) => services.local.get(key),
    set: (key, value) => services.local.set(key, value),
    remove: (key) => services.local.remove(key),
  };

  const vault = createSessionVault(secure);
  const net = createNet({
    baseUrl: config.apiUrl,
    client: client(device),
    fetch,
    now: () => clock.now(),
    random,
    session: () => vault.current(),
    isOurWord,
    prove: (hash) => integrity.prove(hash),
    attestAgain: async () => {
      await attestation.attest(true);
    },
    ...(correctClock ? { correctClock } : {}),
  });
  const attestation = createAttestation({
    net: () => services.net,
    integrity: () => services.integrity,
    secure,
    deviceId: () => services.device.id(),
  });
  const shelf = config.assetsUrl || `${config.apiUrl}/v1/assets/files`;
  const assets = createAssets({
    files: packFiles,
    local,
    // guests get the files too, so nobody says who they are
    addressOf: ({ sha256 }) => `${shelf}/${sha256}`,
    net: () => services.net,
    now: () => clock.now(),
    temporary,
    discard,
  });
  const realtime = createRealtime({
    url: config.realtimeUrl,
    open: socket,
    session: () => vault.current(),
    now: () => clock.now(),
    random,
  });

  const services: Services = { ...rest, net, realtime, assets, audio: audio(assets.sounds) };
  return {
    services,
    backstage: {
      vault,
      attestation,
      random,
      notBefore: (time, atLeast) => notBefore?.(time, atLeast),
      aheadBy: () => aheadBy?.() ?? { ms: 0, isSure: true },
      onSignedOut: (listener) => net.onSignedOut(listener),
      openAssets() {
        // an app that was closed in the middle of a photo, or while the family was looking for a place for its file, has left it here
        for (const file of FOR_A_MOMENT) void discard(file).catch(() => undefined);
        return assets.open();
      },
    },
  };
}
