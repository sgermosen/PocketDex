/** Proofs that this is the genuine app on a genuine phone: App Attest (iOS) and Play Integrity (Android). */
import * as AppIntegrity from '@expo/app-integrity';
import type { AttestDeviceRequest, IntegrityProof } from '@game/core';
import { Platform } from 'react-native';
import { config } from '../../config.ts';
import type { IntegrityService, SecureStorage } from '../../contracts/services.ts';
import { createDevIntegrity } from '../net/dev-integrity.ts';
import { hashText } from '../net/signing.ts';
import { SECURE } from '../shared/keys.ts';

/** The private key itself never leaves the Secure Enclave; this is only its name. */
const KEY = SECURE.proofKey;
const codeOf = (error: unknown): string => String((error as { code?: unknown } | null)?.code ?? '');

function createApple(secure: SecureStorage): IntegrityService {
  async function freshKey(challenge: string): Promise<{ keyId: string; attestation: string }> {
    const keyId = await AppIntegrity.generateKeyAsync();
    const attestation = await AppIntegrity.attestKeyAsync(keyId, challenge);
    await secure.set(KEY, keyId);
    return { keyId, attestation };
  }
  return {
    async attest(challenge) {
      const request: AttestDeviceRequest = { platform: 'ios', challenge };
      // iPads and phones without the service answer the server's work challenge instead
      if (!AppIntegrity.isSupported) return request;
      return { ...request, ...(await freshKey(challenge)) };
    },
    async prove(hash) {
      // a name that the vault does not tell is no name: the server asks for a new proof key, and the purchase goes on
      const keyId = AppIntegrity.isSupported ? await secure.get(KEY).catch(() => null) : null;
      if (!keyId) return null;
      try {
        return {
          kind: 'appattest',
          keyId,
          assertion: await AppIntegrity.generateAssertionAsync(keyId, hashText(hash)),
        };
      } catch (error) {
        // after a new installation the name may still be in the Keychain, but the key is gone: register again
        if (codeOf(error).endsWith('INVALID_KEY')) await secure.remove(KEY);
        return null;
      }
    },
  };
}

function createGoogle(): IntegrityService {
  let provider: Promise<void> | null = null;
  const prepare = (): Promise<void> => {
    provider ??= AppIntegrity.prepareIntegrityTokenProviderAsync(config.googleCloudProject).catch((error) => {
      provider = null;
      throw error;
    });
    return provider;
  };
  async function token(text: string): Promise<string | null> {
    if (!config.googleCloudProject) return null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await prepare();
        return await AppIntegrity.requestIntegrityCheckAsync(text);
      } catch (error) {
        // the provider expires after some hours; phones without Google Play never get one
        provider = null;
        if (!/PROVIDER_INVALID|PROVIDER_NOT_PREPARED/.test(codeOf(error))) return null;
      }
    }
    return null;
  }
  return {
    async attest(challenge) {
      const proof = await token(challenge);
      return { platform: 'android', challenge, ...(proof ? { token: proof } : {}) };
    },
    async prove(hash): Promise<IntegrityProof | null> {
      const proof = await token(hashText(hash));
      return proof ? { kind: 'playintegrity', token: proof } : null;
    },
  };
}

export function createIntegrity(secure: SecureStorage): IntegrityService {
  if (config.integrity === 'dev') return createDevIntegrity(Platform.OS === 'ios' ? 'ios' : 'android');
  return Platform.OS === 'ios' ? createApple(secure) : createGoogle();
}
