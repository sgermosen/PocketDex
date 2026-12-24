/** A small certificate authority and a CBOR writer, so that tests can play Apple. */
import type { KeyObject } from 'node:crypto';
import { generateKeyPairSync, sign } from 'node:crypto';

const lengthOf = (size: number): Buffer => {
  if (size < 128) return Buffer.from([size]);
  const bytes: number[] = [];
  for (let rest = size; rest > 0; rest = Math.floor(rest / 256)) bytes.unshift(rest % 256);
  return Buffer.from([0x80 | bytes.length, ...bytes]);
};
export const der = (tag: number, ...content: Buffer[]): Buffer => {
  const body = Buffer.concat(content);
  return Buffer.concat([Buffer.from([tag]), lengthOf(body.length), body]);
};
export const sequence = (...content: Buffer[]): Buffer => der(0x30, ...content);
export const octets = (body: Buffer): Buffer => der(0x04, body);

export function oid(text: string): Buffer {
  const [first = 0, second = 0, ...rest] = text.split('.').map(Number);
  const bytes = [first * 40 + second];
  for (const part of rest) {
    const group = [part & 0x7f];
    for (let left = part >> 7; left > 0; left >>= 7) group.unshift((left & 0x7f) | 0x80);
    bytes.push(...group);
  }
  return der(0x06, Buffer.from(bytes));
}

const name = (text: string): Buffer => sequence(der(0x31, sequence(oid('2.5.4.3'), der(0x0c, Buffer.from(text)))));
export const time = (ms: number): Buffer =>
  der(0x18, Buffer.from(`${new Date(ms).toISOString().replace(/[-:T]|\.\d+/g, '')}`));

export interface Extension {
  oid: string;
  value: Buffer;
  critical?: boolean;
}

export interface Identity {
  name: string;
  privateKey: KeyObject;
  publicKey: KeyObject;
  /** DER form. */
  certificate: Buffer;
}

export interface CertificateWishes {
  name: string;
  issuer?: Identity;
  ca?: boolean;
  curve?: 'P-256' | 'P-384';
  notBefore: number;
  notAfter: number;
  extensions?: Extension[];
  /** Certificate for a key that exists already. */
  key?: Pick<Identity, 'privateKey' | 'publicKey'>;
}

let serial = 1;

/** A certificate, with a new key when none is given. Signs itself when there is no issuer. */
export function issue(wishes: CertificateWishes): Identity {
  const { privateKey, publicKey } = wishes.key ?? generateKeyPairSync('ec', { namedCurve: wishes.curve ?? 'P-256' });
  const signer = wishes.issuer?.privateKey ?? privateKey;
  const algorithm = sequence(oid('1.2.840.10045.4.3.3'));
  const extensions: Extension[] = [
    { oid: '2.5.29.19', critical: true, value: wishes.ca ? sequence(der(0x01, Buffer.from([0xff]))) : sequence() },
    ...(wishes.extensions ?? []),
  ];
  const body = sequence(
    der(0xa0, der(0x02, Buffer.from([2]))),
    der(0x02, Buffer.from([serial++ % 128])),
    algorithm,
    name(wishes.issuer?.name ?? wishes.name),
    sequence(time(wishes.notBefore), time(wishes.notAfter)),
    name(wishes.name),
    publicKey.export({ type: 'spki', format: 'der' }),
    der(
      0xa3,
      sequence(
        ...extensions.map((e) =>
          sequence(oid(e.oid), ...(e.critical ? [der(0x01, Buffer.from([0xff]))] : []), octets(e.value)),
        ),
      ),
    ),
  );
  const signature = der(0x03, Buffer.from([0]), sign('sha384', body, signer));
  return { name: wishes.name, privateKey, publicKey, certificate: sequence(body, algorithm, signature) };
}

export const pem = (certificate: Buffer): string =>
  `-----BEGIN CERTIFICATE-----\n${certificate.toString('base64').replace(/.{64}/g, '$&\n')}\n-----END CERTIFICATE-----\n`;

export type CborInput = number | string | Buffer | CborInput[] | { [key: string]: CborInput };

export function cbor(value: CborInput): Buffer {
  const head = (type: number, size: number): Buffer => {
    if (size < 24) return Buffer.from([(type << 5) | size]);
    if (size < 256) return Buffer.from([(type << 5) | 24, size]);
    const out = Buffer.alloc(3);
    out[0] = (type << 5) | 25;
    out.writeUInt16BE(size, 1);
    return out;
  };
  if (typeof value === 'number') return head(0, value);
  if (typeof value === 'string') return Buffer.concat([head(3, Buffer.byteLength(value)), Buffer.from(value)]);
  if (Buffer.isBuffer(value)) return Buffer.concat([head(2, value.length), value]);
  if (Array.isArray(value)) return Buffer.concat([head(4, value.length), ...value.map(cbor)]);
  const entries = Object.entries(value);
  return Buffer.concat([head(5, entries.length), ...entries.flatMap(([k, v]) => [cbor(k), cbor(v)])]);
}
