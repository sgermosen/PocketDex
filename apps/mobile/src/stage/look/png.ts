/** Writes small PNG pictures without a library. The pixels are packed as runs, which is plenty for soft little sprites. */
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of bytes) c = crcTable[(c ^ byte) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler(bytes: Uint8Array): number {
  let [a, b] = [1, 0];
  for (const byte of bytes) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

/** Deflate with the fixed code table. Only repeats of the last four bytes are looked for: one pixel, again and again. */
function squeeze(bytes: Uint8Array): Uint8Array {
  const out: number[] = [];
  let [held, count] = [0, 0];
  const bits = (value: number, length: number): void => {
    held |= value << count;
    count += length;
    while (count >= 8) {
      out.push(held & 255);
      held >>>= 8;
      count -= 8;
    }
  };
  const code = (value: number, length: number): void => {
    let turned = 0;
    for (let i = 0; i < length; i++) turned |= ((value >> i) & 1) << (length - 1 - i);
    bits(turned, length);
  };
  const symbol = (s: number): void => {
    if (s < 144) code(48 + s, 8);
    else if (s < 256) code(400 + s - 144, 9);
    else if (s < 280) code(s - 256, 7);
    else code(192 + s - 280, 8);
  };
  bits(1, 1);
  bits(1, 2);
  for (let i = 0; i < bytes.length; ) {
    let run = 0;
    if (i >= 4) while (run < 258 && i + run < bytes.length && bytes[i + run] === bytes[i + run - 4]) run++;
    if (run >= 6) {
      // lengths of 6 to 10 have a code each, 258 has the last one; the runs between are split into these
      const length = run >= 258 ? 258 : Math.min(run, 10);
      symbol(length === 258 ? 285 : 254 + length);
      code(3, 5);
      i += length;
    } else {
      symbol(bytes[i]!);
      i++;
    }
  }
  symbol(256);
  if (count > 0) bits(0, 8 - count);
  return Uint8Array.from(out);
}

type Chunk = readonly [name: string, bytes: Uint8Array];
const paletteChunks = (palette: Uint8Array): [colours: Chunk, clear: Chunk] => [
  ['PLTE', Uint8Array.from({ length: 768 }, (_, i) => palette[Math.floor(i / 3) * 4 + (i % 3)]!)],
  ['tRNS', Uint8Array.from({ length: 256 }, (_, i) => palette[i * 4 + 3]!)],
];
/** Writes one chunk at `at` and answers where the next one begins. */
function put(file: Uint8Array, at: number, [name, bytes]: Chunk): number {
  const body = new Uint8Array(4 + bytes.length);
  body.set([...name].map((letter) => letter.charCodeAt(0)));
  body.set(bytes, 4);
  const out = new DataView(file.buffer, at);
  out.setUint32(0, bytes.length);
  file.set(body, at + 4);
  out.setUint32(4 + body.length, crc(body));
  return at + 8 + body.length;
}

/** pixels = RGBA, 8 bits each, top row first. With a palette (256 times RGBA) one number for every point. */
export function encodePng(width: number, height: number, pixels: Uint8Array, palette?: Uint8Array): Uint8Array {
  const line = width * (palette ? 1 : 4);
  const rows = new Uint8Array(height * (line + 1));
  for (let y = 0; y < height; y++) rows.set(pixels.subarray(y * line, (y + 1) * line), y * (line + 1) + 1);
  const packed = squeeze(rows);
  const data = new Uint8Array(packed.length + 6);
  data.set([0x78, 0x01]);
  data.set(packed, 2);
  new DataView(data.buffer).setUint32(packed.length + 2, adler(rows));

  const head = new Uint8Array(13);
  const view = new DataView(head.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  head.set([8, palette ? 3 : 6, 0, 0, 0], 8);

  const chunks: Chunk[] = [
    ['IHDR', head],
    ...(palette ? paletteChunks(palette) : []),
    ['IDAT', data],
    ['IEND', new Uint8Array(0)],
  ];
  const file = new Uint8Array(8 + chunks.reduce((sum, [, bytes]) => sum + 12 + bytes.length, 0));
  file.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  let at = 8;
  for (const chunk of chunks) at = put(file, at, chunk);
  return file;
}

/** The same picture in other colours: only its palette changes, which is a hundred times less work than drawing it. */
export function repaint(file: Uint8Array, palette: Uint8Array): Uint8Array {
  const copy = file.slice();
  let at = 8 + 25; // behind the signature and the head
  for (const chunk of paletteChunks(palette)) at = put(copy, at, chunk);
  return copy;
}
