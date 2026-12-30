/** The services of a real phone. Metro takes this file for iOS and Android, create.ts for the browser harness. */
import { getRandomBytes } from 'expo-crypto';
import { config, HARNESS } from '../config.ts';
import type { Services } from '../contracts/services.ts';
import type { Backstage, Parts } from './assemble.ts';
import { assemble } from './assemble.ts';
import { createAudio } from './phone/audio.ts';
import { camera } from './phone/camera.ts';
import { compass } from './phone/compass.ts';
import { createDevice } from './phone/device.ts';
import { discard, packFiles, temporary } from './phone/files.ts';
import { haptics } from './phone/haptics.ts';
import { createIntegrity } from './phone/integrity.ts';
import { keepSwept } from './phone/leftovers.ts';
import { local } from './phone/local.ts';
import { location } from './phone/location.ts';
import { network } from './phone/network.ts';
import { notifications } from './phone/notifications.ts';
import { secure } from './phone/secure.ts';
import { steps } from './phone/steps.ts';
import { createPhoneStore } from './phone/store.ts';
import type { Socket } from './realtime/client.ts';
import { createClock } from './shared/clock.ts';

/**
 * Android's emulator cannot walk, so an automated run on it simulates the sensors and keeps everything else real.
 * The condition is a constant of the build: release bundles do not contain this code at all.
 */
function simulated(): Partial<Parts> {
  if (process.env.EXPO_PUBLIC_HARNESS === '1') {
    const { simulation } = require('./harness/simulation.ts') as typeof import('./harness/simulation.ts');
    const { clock, steps: s, compass: c, location: l } = simulation;
    return {
      clock,
      steps: s,
      compass: c,
      location: l,
      correctClock: undefined,
      notBefore: undefined,
      aheadBy: undefined,
    };
  }
  return {};
}
/** Development builds have no products in the stores yet. As above, a release bundle does not contain the pretend shop. */
function store(): Services['store'] {
  if (__DEV__ || process.env.EXPO_PUBLIC_HARNESS === '1' || process.env.EXPO_PUBLIC_STORE === 'sandbox') {
    if (config.store === 'sandbox') {
      const { createSandboxStore } =
        require('./harness/sandbox-store.ts') as typeof import('./harness/sandbox-store.ts');
      return createSandboxStore(local);
    }
  }
  return createPhoneStore();
}

export function createServices(): { services: Services; backstage: Backstage } {
  const phone = { now: () => Date.now(), tz: () => -new Date().getTimezoneOffset() };
  keepSwept();
  return assemble({
    ...createClock(phone, local, secure),
    location,
    steps,
    compass,
    camera,
    haptics,
    store: store(),
    integrity: createIntegrity(secure),
    notifications,
    secure,
    local,
    device: createDevice(secure),
    audio: createAudio,
    packFiles,
    temporary,
    discard,
    fetch: network,
    socket: (url) => new WebSocket(url) as unknown as Socket,
    random: getRandomBytes,
    ...(HARNESS ? simulated() : {}),
  });
}
