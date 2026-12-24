/**
 * A small, strict reader for the few CBOR types that App Attest uses (RFC 8949): whole numbers, byte strings, texts,
 * lists and maps of known length. Everything else is refused, because input comes from strangers.
 */
export type CborKey = string | number;
export type CborValue = CborKey | boolean | null | Buffer | CborValue[] | CborMap;
export type CborMap = Map<CborKey, CborValue>;

const MAX_DEPTH = 8;

/** Reads one value and returns where it ended. */
export function readCbor(data: Buffer, offset = 0, depth = 0): { value: CborValue; end: number } {
  if (depth > MAX_DEPTH) throw new Error('CBOR: nested too deeply');
  const first = data[offset];
  if (first === undefined) throw new Error('CBOR: unexpected end');
  const major = first >> 5;
  if (major === 7) return { value: simpleValue(first), end: offset + 1 };
  const { count, at } = readCount(data, offset, first & 31);

  switch (major) {
    case 0:
      return { value: count, end: at };
    case 1:
      return { value: -1 - count, end: at };
    case 2:
    case 3: {
      const end = at + count;
      if (end > data.length) throw new Error('CBOR: string is longer than the data');
      const bytes = data.subarray(at, end);
      return { value: major === 2 ? bytes : new TextDecoder('utf-8', { fatal: true }).decode(bytes), end };
    }
    case 4: {
      const list: CborValue[] = [];
      let end = at;
      for (let i = 0; i < count; i++) {
        const item = readCbor(data, end, depth + 1);
        list.push(item.value);
        end = item.end;
      }
      return { value: list, end };
    }
    case 5: {
      const map: CborMap = new Map();
      let end = at;
      for (let i = 0; i < count; i++) {
        const key = readCbor(data, end, depth + 1);
        if (typeof key.value !== 'string' && typeof key.value !== 'number')
          throw new Error('CBOR: unexpected key type');
        if (map.has(key.value)) throw new Error('CBOR: key appears twice');
        const item = readCbor(data, key.end, depth + 1);
        map.set(key.value, item.value);
        end = item.end;
      }
      return { value: map, end };
    }
    default:
      throw new Error('CBOR: tags are not supported');
  }
}

/** Reads data that holds exactly one value. */
export function decodeCbor(data: Buffer): CborValue {
  const { value, end } = readCbor(data);
  if (end !== data.length) throw new Error('CBOR: extra bytes after the value');
  return value;
}

function simpleValue(first: number): boolean | null {
  if (first === 0xf4) return false;
  if (first === 0xf5) return true;
  if (first === 0xf6) return null;
  throw new Error('CBOR: unsupported simple value');
}

/** The number behind the first byte: a value, a length or a number of entries. */
function readCount(data: Buffer, offset: number, info: number): { count: number; at: number } {
  if (info < 24) return { count: info, at: offset + 1 };
  if (info > 27) throw new Error('CBOR: unknown length');
  const size = 2 ** (info - 24);
  const at = offset + 1 + size;
  if (at > data.length) throw new Error('CBOR: unexpected end');
  const count = size === 8 ? Number(data.readBigUInt64BE(offset + 1)) : data.readUIntBE(offset + 1, size);
  if (!Number.isSafeInteger(count)) throw new Error('CBOR: number is too large');
  return { count, at };
}
