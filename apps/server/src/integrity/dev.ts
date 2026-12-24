/**
 * Stand-in for Apple and Google on a developer's machine, in tests and in the web harness: a code made with a key that
 * everybody can read in this repository. It proves nothing, so it only works while the server runs in dev mode.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export interface DevProof {
  /** base64url(HMAC-SHA256(key, hash)) */
  make(hash: Buffer): string;
  makeForChallenge(challenge: string): string;
  check(mac: string, hash: Buffer): boolean;
  checkChallenge(mac: string, challenge: string): boolean;
}

export function createDevProof(options: { mode: 'dev' | 'monitor' | 'enforce'; devKey: string }): DevProof {
  if (options.mode !== 'dev') throw new Error('Development proofs can only be used with INTEGRITY_MODE=dev');
  if (!options.devKey) throw new Error('INTEGRITY_DEV_KEY is empty');
  const sign = (hash: Buffer): Buffer => createHmac('sha256', options.devKey).update(hash).digest();
  const challengeHash = (challenge: string): Buffer => createHash('sha256').update(challenge).digest();
  const check = (mac: string, hash: Buffer): boolean => {
    const given = Buffer.from(mac, 'base64url');
    const wanted = sign(hash);
    return given.length === wanted.length && timingSafeEqual(given, wanted);
  };
  return {
    make: (hash) => sign(hash).toString('base64url'),
    makeForChallenge: (challenge) => sign(challengeHash(challenge)).toString('base64url'),
    check,
    checkChallenge: (mac, challenge) => check(mac, challengeHash(challenge)),
  };
}
