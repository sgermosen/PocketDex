/** Shows the server once per installation that this is the genuine app, and does the work challenge when it cannot. */
import type { DeviceTrust, WorkAnswer } from '@game/core';
import type { IntegrityService, NetService, SecureStorage } from '../../contracts/services.ts';
import { SECURE } from '../shared/keys.ts';
import { solveWork } from './work.ts';

const KEY = SECURE.trust;

export interface AttestationDeps {
  net(): NetService;
  integrity(): IntegrityService;
  secure(): SecureStorage;
  deviceId(): Promise<string>;
}
export interface Attestation {
  /** Registers this phone's proof key. Does nothing when that already happened, unless `again`. */
  attest(again?: boolean): Promise<DeviceTrust>;
  /** What registering and signing in need besides the form. */
  work(): Promise<WorkAnswer | undefined>;
}

export function createAttestation(deps: AttestationDeps): Attestation {
  let running: Promise<DeviceTrust> | null = null;

  async function register(): Promise<DeviceTrust> {
    const net = deps.net();
    const deviceId = await deps.deviceId();
    const { challenge } = await net.call('POST /v1/device/challenge', { body: { deviceId } });
    const answer = await deps.integrity().attest(challenge);
    const { trust } = await net.call('POST /v1/device/attest', { body: { ...answer, deviceId } });
    await deps.secure().set(KEY, trust);
    return trust;
  }

  return {
    async attest(again = false) {
      const known = again ? null : await deps.secure().get(KEY);
      if (known === 'verified' || known === 'basic') return known;
      running ??= register().finally(() => {
        running = null;
      });
      return running;
    },
    async work() {
      const deviceId = await deps.deviceId();
      const { challenge, difficulty } = await deps.net().call('POST /v1/device/challenge', { body: { deviceId } });
      return difficulty > 0 ? { challenge, answer: await solveWork(challenge, difficulty) } : undefined;
    },
  };
}
