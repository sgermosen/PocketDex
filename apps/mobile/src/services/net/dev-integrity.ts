/**
 * Stand-in for the proofs of Apple and Google. Simulators and the test harness have none; their server runs with
 * INTEGRITY_MODE=dev and accepts this. Every other server refuses it, so it is harmless in any build.
 */
import type { DevicePlatform } from '@game/core';
import type { IntegrityService } from '../../contracts/services.ts';
import { devAttestation, devProof } from './signing.ts';

export const createDevIntegrity = (platform: DevicePlatform): IntegrityService => ({
  attest: async (challenge) => ({ platform, challenge, token: devAttestation(challenge) }),
  prove: async (hash) => devProof(hash),
});
