/**
 * App Attest: proves that a request comes from our own app on a real iPhone or iPad.
 *
 * Registration: the phone makes a key in its Secure Enclave and Apple signs a statement about it (attestation).
 * Later every sensitive request is signed with that key (assertion) together with a counter that only grows.
 * Steps as in https://developer.apple.com/documentation/devicecheck/validating-apps-that-connect-to-your-server
 */
import { createHash, createPublicKey, verify, X509Certificate } from 'node:crypto';
import { APP_ATTEST_ROOT } from './apple-root.ts';
import type { CborValue } from './cbor.ts';
import { decodeCbor } from './cbor.ts';
import { certificateExtension, derChildren, readDer, TAG } from './der.ts';

export interface AppAttestOptions {
  teamId: string;
  bundleId: string;
  /** 'development' also accepts keys of builds that were started from Xcode. */
  environment: 'production' | 'development';
  /** PEM text of the trusted root. Only tests bring their own. */
  root?: string;
  now?: () => number;
}

export interface AttestedKey {
  /** Base64, as the phone wrote it. */
  keyId: string;
  /** Base64 of the DER encoded SPKI. */
  publicKey: string;
  counter: 0;
  environment: 'production' | 'development';
}

export type Answer<T> = ({ ok: true } & T) | { ok: false; reason: string };

export interface AppAttest {
  attestation(input: { keyId: string; attestation: string; challenge: string }): Answer<{ key: AttestedKey }>;
  assertion(input: {
    keyId: string;
    assertion: string;
    requestHash: Buffer;
    key: { keyId: string; publicKey: string; counter: number };
  }): Answer<{ counter: number }>;
}

const NONCE_EXTENSION = '1.2.840.113635.100.8.2';
const AAGUID = {
  production: Buffer.concat([Buffer.from('appattest'), Buffer.alloc(7)]),
  development: Buffer.from('appattestdevelop'),
};

/** Offsets in the authenticator data, see https://www.w3.org/TR/webauthn-3/#sctn-authenticator-data */
const AT = { flags: 32, counter: 33, aaguid: 37, idLength: 53, id: 55 } as const;

class Refusal extends Error {}
function must(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Refusal(reason);
}

const sha256 = (...parts: Array<Buffer | string>): Buffer => {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(part);
  return hash.digest();
};

/** Everything that goes wrong while reading data from outside is a "no", never a crash. */
function answer<T>(read: () => T): Answer<T> {
  try {
    return { ok: true, ...read() };
  } catch (error) {
    return { ok: false, reason: error instanceof Refusal ? error.message : 'unreadable data' };
  }
}

function field(value: CborValue | undefined, key: string): CborValue | undefined {
  return value instanceof Map ? value.get(key) : undefined;
}
function bytes(value: CborValue | undefined, what: string): Buffer {
  must(Buffer.isBuffer(value), `${what} is missing`);
  return value;
}

/**
 * The phone's API wants a hash of "client data". Our app hands over the request hash as text (base64url, see
 * IntegrityProof in @game/core) and the library hashes that text; a native caller may pass the 32 bytes or the hex text.
 * All three bind the assertion to the same request.
 */
const clientDataHashes = (requestHash: Buffer): Buffer[] => [
  sha256(requestHash.toString('base64url')),
  requestHash,
  sha256(requestHash.toString('hex')),
];

export function createAppAttest(options: AppAttestOptions): AppAttest {
  const root = new X509Certificate(options.root ?? APP_ATTEST_ROOT);
  const now = options.now ?? Date.now;
  const appIdHash = sha256(`${options.teamId}.${options.bundleId}`);

  function checkChain(leaf: X509Certificate, intermediate: X509Certificate): void {
    must(intermediate.ca && !leaf.ca, 'certificate chain is not built correctly');
    must(
      intermediate.checkIssued(root) && intermediate.verify(root.publicKey),
      'certificate chain does not end at the trusted root',
    );
    must(
      leaf.checkIssued(intermediate) && leaf.verify(intermediate.publicKey),
      'key certificate is not signed by the intermediate',
    );
    for (const certificate of [leaf, intermediate, root]) {
      const t = now();
      must(
        Date.parse(certificate.validFrom) <= t && t <= Date.parse(certificate.validTo),
        'certificate is not valid at this time',
      );
    }
  }

  function nonceOf(certificate: X509Certificate): Buffer {
    const extension = certificateExtension(certificate.raw, NONCE_EXTENSION);
    must(extension, 'certificate has no nonce');
    const [wrapped] = derChildren(readDer(extension));
    must(wrapped?.tag === TAG.context1, 'nonce has an unknown form');
    const nonce = readDer(wrapped.body);
    must(nonce.tag === TAG.octetString, 'nonce has an unknown form');
    return nonce.body;
  }

  function readEnvironment(authData: Buffer): 'production' | 'development' {
    const aaguid = authData.subarray(AT.aaguid, AT.idLength);
    if (aaguid.equals(AAGUID.production)) return 'production';
    must(aaguid.equals(AAGUID.development), 'unknown attestation environment');
    must(options.environment === 'development', 'keys of development builds are not accepted');
    return 'development';
  }

  return {
    attestation: (input) =>
      answer(() => {
        const object = decodeCbor(Buffer.from(input.attestation, 'base64'));
        must(field(object, 'fmt') === 'apple-appattest', 'not an App Attest statement');
        const statement = field(object, 'attStmt');
        const chain = field(statement, 'x5c');
        must(Array.isArray(chain) && chain.length === 2, 'certificate chain must have two entries');
        const leaf = new X509Certificate(bytes(chain[0], 'key certificate'));
        checkChain(leaf, new X509Certificate(bytes(chain[1], 'intermediate certificate')));

        const authData = bytes(field(object, 'authData'), 'authenticator data');
        must(authData.length > AT.id, 'authenticator data is too short');
        must(
          nonceOf(leaf).equals(sha256(authData, sha256(input.challenge))),
          'statement was made for another challenge',
        );

        const { asymmetricKeyType, asymmetricKeyDetails } = leaf.publicKey;
        must(asymmetricKeyType === 'ec' && asymmetricKeyDetails?.namedCurve === 'prime256v1', 'unexpected key type');
        const spki = leaf.publicKey.export({ type: 'spki', format: 'der' });
        // the last 65 bytes of a P-256 SPKI are the uncompressed point, whose hash is the key id
        const keyId = sha256(spki.subarray(-65));
        must(Buffer.from(input.keyId, 'base64').equals(keyId), 'key id does not belong to the key');

        must(authData.subarray(0, AT.flags).equals(appIdHash), 'statement was made for another app');
        must(authData.readUInt32BE(AT.counter) === 0, 'a new key must start at counter 0');
        const environment = readEnvironment(authData);
        const idEnd = AT.id + authData.readUInt16BE(AT.idLength);
        must(authData.subarray(AT.id, idEnd).equals(keyId), 'credential id does not belong to the key');

        return {
          key: {
            keyId: keyId.toString('base64'),
            publicKey: spki.toString('base64'),
            counter: 0 as const,
            environment,
          },
        };
      }),

    assertion: (input) =>
      answer(() => {
        must(
          Buffer.from(input.keyId, 'base64').equals(Buffer.from(input.key.keyId, 'base64')),
          'device registered another key',
        );
        const object = decodeCbor(Buffer.from(input.assertion, 'base64'));
        const signature = bytes(field(object, 'signature'), 'signature');
        const authData = bytes(field(object, 'authenticatorData'), 'authenticator data');
        must(authData.length >= AT.aaguid, 'authenticator data is too short');
        must(authData.subarray(0, AT.flags).equals(appIdHash), 'assertion was made for another app');

        const key = createPublicKey({ key: Buffer.from(input.key.publicKey, 'base64'), format: 'der', type: 'spki' });
        const signed = clientDataHashes(input.requestHash).some((hash) =>
          verify('sha256', sha256(authData, hash), key, signature),
        );
        must(signed, 'signature does not fit this request');

        const counter = authData.readUInt32BE(AT.counter);
        must(counter > input.key.counter, 'counter did not grow');
        return { counter };
      }),
  };
}
