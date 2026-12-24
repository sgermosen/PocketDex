/** Text and random-looking bytes without help from Node or the browser. */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VALUE = new Map([...ALPHABET].map((c, i) => [c, i]));

export function toBase64Url(bytes: Uint8Array): string {
  let out = '';
  let bits = 0;
  let held = 0;
  for (const b of bytes) {
    bits = (bits << 8) | b;
    held += 8;
    while (held >= 6) {
      held -= 6;
      out += ALPHABET[(bits >> held) & 63];
    }
    bits &= (1 << held) - 1;
  }
  return held ? out + ALPHABET[(bits << (6 - held)) & 63] : out;
}

/** null when the text is not exactly what toBase64Url writes. */
export function fromBase64Url(text: string): Uint8Array | null {
  const out = new Uint8Array(Math.floor((text.length * 6) / 8));
  let bits = 0;
  let held = 0;
  let at = 0;
  for (const c of text) {
    const v = VALUE.get(c);
    if (v === undefined) return null;
    bits = (bits << 6) | v;
    held += 6;
    if (held >= 8) {
      held -= 8;
      out[at++] = (bits >> held) & 255;
      bits &= (1 << held) - 1;
    }
  }
  return bits === 0 && held < 6 ? out : null;
}

const quarter = (s: Uint32Array, a: number, b: number, c: number, d: number): void => {
  const mix = (x: number, y: number, z: number, turn: number): void => {
    s[x] = s[x]! + s[y]!;
    const v = s[z]! ^ s[x]!;
    s[z] = (v << turn) | (v >>> (32 - turn));
  };
  mix(a, b, d, 16);
  mix(c, d, b, 12);
  mix(a, b, d, 8);
  mix(c, d, b, 7);
};

/**
 * ChaCha20 key stream for a 16-byte key. The slot numbers of a globe come from it, so that nobody without
 * the salt can tell which two numbers are neighbours.
 */
export function keyStream(key: Uint8Array, nonce: number, length: number): Uint8Array {
  if (key.length !== 16) throw new Error('The key must have 16 bytes');
  const word = (i: number): number => key[i]! | (key[i + 1]! << 8) | (key[i + 2]! << 16) | (key[i + 3]! << 24);
  const k = [word(0), word(4), word(8), word(12)];
  const out = new Uint8Array(length);
  for (let block = 0; block * 64 < length; block++) {
    const start = Uint32Array.from([0x61707865, 0x3120646e, 0x79622d36, 0x6b206574, ...k, ...k, block, nonce, 0, 0]);
    const s = start.slice();
    for (let round = 0; round < 10; round++) {
      for (let i = 0; i < 4; i++) quarter(s, i, i + 4, i + 8, i + 12);
      for (let i = 0; i < 4; i++) quarter(s, i, 4 + ((i + 1) & 3), 8 + ((i + 2) & 3), 12 + ((i + 3) & 3));
    }
    for (let i = 0; i < 64 && block * 64 + i < length; i++) {
      const w = (s[i >> 2]! + start[i >> 2]!) >>> 0;
      out[block * 64 + i] = (w >>> ((i & 3) * 8)) & 255;
    }
  }
  return out;
}
