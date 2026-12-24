/** Just enough DER to read one extension of an X.509 certificate, which node:crypto does not expose. */

export interface DerNode {
  tag: number;
  /** Content without tag and length. */
  body: Buffer;
  /** Offset after this node in the data it was read from. */
  end: number;
}

export const TAG = { octetString: 0x04, oid: 0x06, sequence: 0x30, context1: 0xa1, context3: 0xa3 } as const;

export function readDer(data: Buffer, offset = 0): DerNode {
  const tag = data[offset];
  const first = data[offset + 1];
  if (tag === undefined || first === undefined) throw new Error('DER: unexpected end');
  let start = offset + 2;
  let length = first;
  if (first & 0x80) {
    const size = first & 0x7f;
    if (size === 0 || size > 4 || start + size > data.length) throw new Error('DER: unsupported length');
    length = data.readUIntBE(start, size);
    start += size;
  }
  const end = start + length;
  if (end > data.length) throw new Error('DER: content is longer than the data');
  return { tag, body: data.subarray(start, end), end };
}

export function derChildren(node: DerNode): DerNode[] {
  const out: DerNode[] = [];
  for (let at = 0; at < node.body.length; ) {
    const child = readDer(node.body, at);
    out.push(child);
    at = child.end;
  }
  return out;
}

export function encodeOid(oid: string): Buffer {
  const parts = oid.split('.').map(Number);
  const [a, b, ...rest] = parts;
  if (a === undefined || b === undefined || parts.some((n) => !Number.isSafeInteger(n) || n < 0)) {
    throw new Error(`Not an object identifier: ${oid}`);
  }
  const bytes = [a * 40 + b];
  for (const part of rest) {
    const digits = [part % 128];
    for (let left = Math.floor(part / 128); left > 0; left = Math.floor(left / 128))
      digits.unshift((left % 128) | 0x80);
    bytes.push(...digits);
  }
  return Buffer.from(bytes);
}

/** Content of the extension with this object identifier, or undefined when the certificate does not have it. */
export function certificateExtension(certificate: Buffer, oid: string): Buffer | undefined {
  const wanted = encodeOid(oid);
  const [toBeSigned] = derChildren(readDer(certificate));
  if (!toBeSigned) throw new Error('DER: not a certificate');
  const wrapper = derChildren(toBeSigned).find((n) => n.tag === TAG.context3);
  if (!wrapper) return undefined;
  for (const extension of derChildren(readDer(wrapper.body))) {
    const fields = derChildren(extension);
    if (fields[0]?.tag !== TAG.oid || !fields[0].body.equals(wanted)) continue;
    const value = fields.at(-1);
    return value?.tag === TAG.octetString ? value.body : undefined;
  }
  return undefined;
}
