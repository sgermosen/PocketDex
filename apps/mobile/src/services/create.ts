/** The services of the browser harness. It exists for tests only; the phone uses create.native.ts. */
import { randomUUID } from 'expo-crypto';
import type { Services } from '../contracts/services.ts';
import type { Backstage } from './assemble.ts';
import { assemble } from './assemble.ts';
import { grownUpGate } from './grown-up/gate.ts';
import { airplane } from './harness/airplane.ts';
import { onBattery, onLowPower } from './harness/battery.ts';
import { discard, haptics, local, notifications, packFiles, secure, temporary } from './harness/browser.ts';
import { write } from './harness/diary.ts';
import { grownUpAnswer } from './harness/grown-up.ts';
import { pretendRoom } from './harness/room.ts';
import { createSandboxStore } from './harness/sandbox-store.ts';
import { simulation } from './harness/simulation.ts';
import { createDevIntegrity } from './net/dev-integrity.ts';
import { createAudio } from './phone/audio.ts';
import { SECURE } from './shared/keys.ts';

const device: Services['device'] = {
  async id() {
    const known = await secure.get(SECURE.deviceId);
    if (known) return known;
    const fresh = randomUUID();
    await secure.set(SECURE.deviceId, fresh);
    return fresh;
  },
  get platform() {
    return pretendRoom.getState().phone;
  },
  version: '0.0.0',
  locales: () => [...navigator.languages],
  arSupport: async () => pretendRoom.getState().support,
  keepAwake: (on) => write('awake', on),
  async hidden(on) {
    write('hidden', on);
    return on;
  },
  onBattery,
  onLowPower,
  confirmGrownUp: async (reason) =>
    grownUpAnswer.current === 'ask' ? grownUpGate.ask(reason) : grownUpAnswer.current === 'yes',
  shareImage: async (uri) => write('shared', uri),
  async saveImage(uri) {
    write('saved', uri);
    return true;
  },
  async openLink(url) {
    write('opened', url);
    return true;
  },
  async shareFile(uri) {
    write('shared', uri);
    return true;
  },
  openSettings: () => write('opened', 'settings'),
};

/** The real mixer and player, plus a note of what was played. */
function audio(sounds: Parameters<typeof createAudio>[0]): Services['audio'] {
  const real = createAudio(sounds);
  let loops: Array<{ id: string }> = [];
  function goesOn(next: typeof loops): void {
    loops = next;
    write(
      'loops',
      loops.map(({ id }) => id),
    );
  }
  return {
    ...real,
    music(id, options) {
      // the same theme with all of its instruments is another one for the ear
      write('music', id && options?.wonder ? `${id}-wonder` : id);
      real.music(id, options);
    },
    play(id, options) {
      write(id.startsWith('footstep-') ? 'steps' : 'sounds', id);
      real.play(id, options);
    },
    loop(id, options) {
      const loop = real.loop(id, options);
      const entry = { id };
      goesOn([...loops, entry]);
      return {
        set: loop.set,
        stop() {
          loop.stop();
          goesOn(loops.filter((one) => one !== entry));
        },
      };
    },
  };
}

export function createServices(): { services: Services; backstage: Backstage } {
  const { clock, steps, compass, location, camera } = simulation;
  return assemble({
    clock,
    steps,
    compass,
    location,
    camera,
    haptics,
    notifications,
    secure,
    local,
    device,
    audio,
    temporary,
    discard,
    store: createSandboxStore(local),
    integrity: createDevIntegrity('web'),
    packFiles: packFiles(airplane.fetch),
    fetch: airplane.fetch,
    socket: airplane.socket,
    random: (bytes) => crypto.getRandomValues(new Uint8Array(bytes)),
  });
}
