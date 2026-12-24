/** The light around everything: a small photo studio with soft boxes, painted by code into an environment picture. */
import { encodeHdr } from './hdr.ts';

export type LinearRgb = readonly [number, number, number];

/** A glowing panel on the wall of the studio. Angles in degrees: azimuth 0 = south (+z, where the viewer stands), 90 = east. */
export interface SoftBox {
  azimuth: number;
  elevation: number;
  width: number;
  height: number;
  /** Width of the soft edge in degrees. */
  soft: number;
  light: LinearRgb;
}

export interface Studio {
  top: LinearRgb;
  horizon: LinearRgb;
  floor: LinearRgb;
  boxes: readonly SoftBox[];
}

const smooth = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const wrapDegrees = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;

/** How much of the panel is seen in this direction, 0 to 1. */
export function boxAmount(box: SoftBox, azimuth: number, elevation: number): number {
  // Panels are as wide as they look: near the zenith a degree of azimuth is short.
  const x = Math.abs(wrapDegrees(azimuth - box.azimuth)) * Math.cos((elevation * Math.PI) / 180);
  const y = Math.abs(elevation - box.elevation);
  const edge = (distance: number, half: number): number => 1 - smooth(half - box.soft, half + box.soft, distance);
  return edge(x, box.width / 2) * edge(y, box.height / 2);
}

/** Light arriving from a direction. */
export function studioLight(studio: Studio, azimuth: number, elevation: number): [number, number, number] {
  const up = elevation >= 0;
  const t = up ? smooth(0, 75, elevation) : smooth(0, 50, -elevation);
  const end = up ? studio.top : studio.floor;
  const light: [number, number, number] = [
    mix(studio.horizon[0], end[0], t),
    mix(studio.horizon[1], end[1], t),
    mix(studio.horizon[2], end[2], t),
  ];
  for (const box of studio.boxes) {
    const amount = boxAmount(box, azimuth, elevation);
    if (amount > 0) for (let c = 0; c < 3; c++) light[c] = mix(light[c]!, box.light[c]!, amount);
  }
  return light;
}

/**
 * Azimuth (0 = +z, 90 = +x) of a column. The engine reads the picture with u = atan(z, x) / 2 pi + 0.5.
 */
export const azimuthOfColumn = (column: number, width: number): number => {
  const angle = ((column + 0.5) / width - 0.5) * 360;
  return wrapDegrees(90 - angle);
};

export function paintStudio(studio: Studio, width = 256, height = 128): Uint8Array {
  const pixels = new Float32Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    const elevation = 90 - ((y + 0.5) / height) * 180;
    for (let x = 0; x < width; x++) {
      const light = studioLight(studio, azimuthOfColumn(x, width), elevation);
      pixels.set(light, (y * width + x) * 3);
    }
  }
  return encodeHdr(width, height, pixels);
}
