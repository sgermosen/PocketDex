/** Turns a code into drawable shapes. The three corner eyes are drawn round, everything else stays exact for scanners. */
import encodeQR from 'qr';

export interface QrShape {
  /** Modules per side, without the quiet border. */
  size: number;
  /** All dark modules except the eyes, as one path on a grid of 1. */
  modules: string;
  /** Upper left corners of the eyes. */
  eyes: Array<{ x: number; y: number }>;
}
const EYE = 7;

export function qrShape(text: string): QrShape {
  // the library insists on a border of one; the quiet border is part of our drawing
  const rows = encodeQR(text, 'raw', { ecc: 'medium', border: 1 })
    .slice(1, -1)
    .map((row) => row.slice(1, -1));
  const size = rows.length;
  const far = size - EYE;
  const inEye = (x: number, y: number): boolean =>
    (x < EYE && y < EYE) || (x >= far && y < EYE) || (x < EYE && y >= far);
  let modules = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < size; x++) {
      if (!row[x] || inEye(x, y)) continue;
      const start = x;
      while (x + 1 < size && row[x + 1] && !inEye(x + 1, y)) x++;
      // a hair more than one unit high, so that no light line shows between the rows
      modules += `M${start} ${y}h${x - start + 1}v1.02h${start - x - 1}z`;
    }
  });
  return {
    size,
    modules,
    eyes: [
      { x: 0, y: 0 },
      { x: far, y: 0 },
      { x: 0, y: far },
    ],
  };
}
