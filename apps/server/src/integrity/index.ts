/** Is this our own app on a genuine device? Asks App Attest, Play Integrity or, in development, a shared key. */
import type { AttestDeviceRequest, DeviceTrust, IntegrityProof } from '@game/core';
import type { DeviceKey, IntegrityVerifier, KnownDevice } from '../adapters.ts';
import { createAppAttest } from './apple.ts';
import { createDevProof } from './dev.ts';
import type { PlayIntegrityOptions } from './google.ts';
import { createPlayIntegrity } from './google.ts';
import type { Fetch, ServiceAccount } from './google-api.ts';

/** A part of the server configuration; every field that is missing switches that check off. */
export interface IntegrityOptions {
  integrity: { mode: 'dev' | 'monitor' | 'enforce'; devKey: string };
  apple?: { teamId: string; bundleId: string; attestEnvironment: 'production' | 'development' };
  google?: { packageName: string; certificates: string[]; serviceAccount?: ServiceAccount };
}

/** Replaced in tests. */
export interface IntegrityTools {
  fetch?: Fetch;
  now?: () => number;
  /** PEM text of another App Attest root. */
  appleRoot?: string;
  play?: Pick<PlayIntegrityOptions, 'device' | 'requireLicence' | 'maxAgeMs' | 'allowTestAnswers'>;
  /** Told why a device was not accepted. The text never contains keys or tokens. */
  refused?: (what: 'register' | 'check', reason: string) => void;
}

type Registered = { trust: DeviceTrust; key?: DeviceKey };
type Checked = { ok: boolean; reason?: string; counter?: number };

const BASIC: Registered = { trust: 'basic' };
const no = (reason: string): Checked => ({ ok: false, reason });

export function createIntegrityVerifier(options: IntegrityOptions, tools: IntegrityTools = {}): IntegrityVerifier {
  const now = tools.now ?? Date.now;
  const apple = options.apple
    ? createAppAttest({
        teamId: options.apple.teamId,
        bundleId: options.apple.bundleId,
        environment: options.apple.attestEnvironment,
        ...(tools.appleRoot ? { root: tools.appleRoot } : {}),
        now,
      })
    : undefined;
  const google = options.google?.serviceAccount
    ? createPlayIntegrity({
        ...tools.play,
        packageName: options.google.packageName,
        certificates: options.google.certificates,
        serviceAccount: options.google.serviceAccount,
        ...(tools.fetch ? { fetch: tools.fetch } : {}),
        now,
      })
    : undefined;
  const dev = options.integrity.mode === 'dev' ? createDevProof(options.integrity) : undefined;

  async function register(input: AttestDeviceRequest): Promise<{ result: Registered; reason?: string }> {
    const { platform, keyId, attestation, token, challenge } = input;
    if (dev && token && dev.checkChallenge(token, challenge)) return { result: { trust: 'verified' } };
    if (platform === 'ios' && keyId && attestation) {
      if (!apple) return { result: BASIC, reason: 'App Attest is not configured' };
      const answer = apple.attestation({ keyId, attestation, challenge });
      if (!answer.ok) return { result: BASIC, reason: answer.reason };
      const { publicKey, counter } = answer.key;
      return { result: { trust: 'verified', key: { keyId: answer.key.keyId, publicKey, counter } } };
    }
    if (platform === 'android' && token) {
      if (!google) return { result: BASIC, reason: 'Play Integrity is not configured' };
      const verdict = await google.check(token, [challenge]);
      return verdict.ok ? { result: { trust: 'verified' } } : { result: BASIC, reason: verdict.reason };
    }
    return { result: BASIC, reason: 'device sent no statement' };
  }

  async function check(proof: IntegrityProof, requestHash: Buffer, device: KnownDevice): Promise<Checked> {
    switch (proof.kind) {
      case 'dev':
        if (!dev) return no('development proofs are switched off');
        return dev.check(proof.mac, requestHash) ? { ok: true } : no('development proof does not fit this request');
      case 'appattest': {
        if (!apple) return no('App Attest is not configured');
        const { keyId, publicKey, counter } = device;
        if (!keyId || !publicKey) return no('device has not registered a key');
        const answer = apple.assertion({
          keyId: proof.keyId,
          assertion: proof.assertion,
          requestHash,
          key: { keyId, publicKey, counter: counter ?? 0 },
        });
        return answer.ok ? { ok: true, counter: answer.counter } : no(answer.reason);
      }
      case 'playintegrity':
        if (!google) return no('Play Integrity is not configured');
        return google.check(proof.token, [requestHash.toString('base64url'), requestHash.toString('hex')]);
      default:
        return no('unknown kind of proof');
    }
  }

  return {
    async register(input) {
      const { result, reason } = await register(input);
      if (reason) tools.refused?.('register', reason);
      return result;
    },
    async check(proof, requestHash, device) {
      const result = await check(proof, requestHash, device);
      if (!result.ok) tools.refused?.('check', result.reason ?? 'no reason');
      return result;
    },
  };
}

export { createAppAttest } from './apple.ts';
export { createDevProof } from './dev.ts';
export { createPlayIntegrity } from './google.ts';
export { GoogleApiError } from './google-api.ts';
