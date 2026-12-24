/** Signatures and proofs exactly as packages/core/src/api.ts describes them. */

import type { IntegrityProof } from '@game/core';
import { canonicalRequest, DEV_INTEGRITY_KEY, HEADERS } from '@game/core';
import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { toBase64Url } from '../shared/base64.ts';

export interface SessionKeys {
  token: string;
  secret: string;
}
export interface RequestToSign {
  method: string;
  /** '/v1/gifts?x=1', without the host. */
  path: string;
  /** Exactly the text that is sent, '' without a body. */
  body: string;
  now: number;
  nonce: string;
}

export const bodyHash = (body: string): string => (body ? bytesToHex(sha256(utf8ToBytes(body))) : '');

export const sign = (secret: string, text: string): string =>
  toBase64Url(hmac(sha256, utf8ToBytes(secret), utf8ToBytes(text)));

/** Headers of a signed request, and the hash that an integrity proof has to cover. */
export function signRequest(
  keys: SessionKeys,
  request: RequestToSign,
): { headers: Record<string, string>; hash: Uint8Array } {
  const timestamp = String(Math.round(request.now));
  const text = canonicalRequest(request.method, request.path, timestamp, request.nonce, bodyHash(request.body));
  return {
    headers: {
      authorization: `Bearer ${keys.token}`,
      [HEADERS.timestamp]: timestamp,
      [HEADERS.nonce]: request.nonce,
      [HEADERS.signature]: sign(keys.secret, text),
    },
    hash: sha256(utf8ToBytes(text)),
  };
}

export const proofHeader = (proof: IntegrityProof): string => toBase64Url(utf8ToBytes(JSON.stringify(proof)));

/** The text form of a hash or challenge that the system libraries of Apple and Google take. */
export const hashText = (hash: Uint8Array): string => toBase64Url(hash);

// ---------------------------------------------------------------- development proofs (INTEGRITY_MODE=dev only)

const devMac = (hash: Uint8Array): string => toBase64Url(hmac(sha256, utf8ToBytes(DEV_INTEGRITY_KEY), hash));

export const devProof = (hash: Uint8Array): IntegrityProof => ({ kind: 'dev', mac: devMac(hash) });
export const devAttestation = (challenge: string): string => devMac(sha256(utf8ToBytes(challenge)));
