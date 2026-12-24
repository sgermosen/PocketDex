/** Puts the parts of a platform together: everything above the hardware is the same code on the phone and in the harness. */
import type { AssetFile } from '@game/core';
import { config } from '../config.ts';
import type {
  AssetService,
  DeviceService,
  LocalStorage,
  SecureStorage,
  Services,
  Unsubscribe,
} from '../contracts/services.ts';
import { AssetError } from './assets/manifest.ts';
import type { Download, PackFiles } from './assets/packs.ts';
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

export interface Parts extends Omit<Services, 'net' | 'realtime' | 'assets' | 'audio'> {
  /** The server knows better what time it is. */
  correctClock?(ms: number): void;
  fetch: Fetch;
  socket(url: string): Socket;
  random(bytes: number): Uint8Array;
  packFiles: PackFiles;
  temporary: AssetService['temporary'];
  audio(sounds: (id: string) => ReturnType<AssetService['model']>[]): Services['audio'];
}

/** For the stores only. Screens never need these. */
export interface Backstage {
  vault: SessionVault;
  attestation: Attestation;
  random(bytes: number): Uint8Array;
  onSignedOut(listener: () => void): Unsubscribe;
  /** Finds out which asset packs are already on the phone. */
  openAssets(): Promise<void>;
}

const client = (device: DeviceService): string => `${device.platform}/${device.version}`;

export function assemble(parts: Parts): { services: Services; backstage: Backstage } {
  const { fetch, socket, random, packFiles, temporary, audio, correctClock, ...rest } = parts;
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
  /** Our own server gives files to families only. The token never travels to another host. */
  function download({ sha256 }: AssetFile): Download {
    if (config.assetsUrl) return { url: `${config.assetsUrl}/${sha256}` };
    const session = vault.current();
    if (!session) throw new AssetError('session', 'More creatures can be loaded after signing in');
    return { url: `${config.apiUrl}/v1/assets/files/${sha256}`, headers: { authorization: `Bearer ${session.token}` } };
  }
  const assets = createAssets({
    files: packFiles,
    local,
    download,
    net: () => services.net,
    now: () => clock.now(),
    temporary,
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
      onSignedOut: (listener) => net.onSignedOut(listener),
      openAssets: assets.open,
    },
  };
}
