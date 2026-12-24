/**
 * Writes Radiance .hdr pictures (RGBE, run length encoded): the only format the 3D engine takes for image based light.
 * Pure TypeScript, so the light of the studio is made on the phone instead of shipping photographs.
 */

/** Shared exponent encoding of one linear colour. */
export function toRgbe(r: number, g: number, b: number): [number, number, number, number] {
  const max = Math.max(r, g, b);
  if (!(max > 1e-32)) return [0, 0, 0, 0];
  const exponent = Math.floor(Math.log2(max)) + 1;
  const scale = 256 / 2 ** exponent;
  const byte = (c: number): number => Math.min(255, Math.max(0, Math.floor(c * scale)));
  return [byte(r), byte(g), byte(b), exponent + 128];
}

const MIN_RUN = 4;

/** Run length encoding of one channel of one line, as the format asks: runs are marked with 128 + length. */
function encodeChannel(line: Uint8Array, out: number[]): void {
  let at = 0;
  while (at < line.length) {
    let run = 1;
    while (at + run < line.length && run < 127 && line[at + run] === line[at]) run++;
    if (run >= MIN_RUN) {
      out.push(128 + run, line[at]!);
      at += run;
      continue;
    }
    const start = at;
    let same = 1;
    at++;
    while (at < line.length && at - start < 128) {
      same = line[at] === line[at - 1] ? same + 1 : 1;
      if (same >= MIN_RUN) {
        at -= MIN_RUN - 1;
        break;
      }
      at++;
    }
    out.push(at - start, ...line.subarray(start, at));
  }
}

/** pixels: linear RGB, 3 numbers per pixel, first line = top of the picture. */
export function encodeHdr(width: number, height: number, pixels: Float32Array): Uint8Array {
  if (width < 8 || width > 0x7fff) throw new Error('The format needs a width of 8 to 32767');
  if (pixels.length !== width * height * 3) throw new Error('Wrong number of pixels');
  const head = `#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`;
  const out: number[] = Array.from(head, (c) => c.charCodeAt(0));
  const channels = [0, 1, 2, 3].map(() => new Uint8Array(width));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 3;
      const rgbe = toRgbe(pixels[at]!, pixels[at + 1]!, pixels[at + 2]!);
      for (let c = 0; c < 4; c++) channels[c]![x] = rgbe[c]!;
    }
    out.push(2, 2, width >> 8, width & 255);
    for (const channel of channels) encodeChannel(channel, out);
  }
  return Uint8Array.from(out);
}
