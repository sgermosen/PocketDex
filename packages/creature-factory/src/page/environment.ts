/**
 * The light of the photo studio as pure numbers: soft boxes, a warm floor bounce and a cool rim. Portraits,
 * the artists' preview and the app use the same picture, so a creature looks the same everywhere.
 */
export type Radiance = [number, number, number];

interface SoftBox {
  normal: Radiance;
  right: Radiance;
  up: Radiance;
  distance: number;
  half: [number, number];
  color: Radiance;
}

const hex = (text: string, power: number): Radiance => {
  const value = Number.parseInt(text.slice(1), 16);
  return [16, 8, 0].map((shift) => (((value >> shift) & 255) / 255) ** 2.2 * power) as Radiance;
};

const unit = ([x, y, z]: Radiance): Radiance => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const cross = (a: Radiance, b: Radiance): Radiance => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Radiance, b: Radiance): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function softBox(at: Radiance, distance: number, w: number, h: number, color: string, power: number): SoftBox {
  const normal = unit(at);
  const right = unit(cross(Math.abs(normal[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], normal));
  return { normal, right, up: cross(normal, right), distance, half: [w / 2, h / 2], color: hex(color, power) };
}

const BOXES: SoftBox[] = [
  softBox([-0.62, 0.72, 0.62], 9, 7.4, 6.2, '#fff3e2', 7.5), // key
  softBox([0.95, 0.42, 0.42], 10, 2.2, 8.5, '#dfeaff', 3.4), // right strip
  softBox([0.75, 0.55, -0.85], 10, 6, 6, '#bcd4ff', 7), // cool rim
  softBox([-0.95, 0.35, -0.75], 10, 3, 7, '#ffd9ef', 4), // pink kicker
  softBox([0, 1, 0.05], 11, 7, 7, '#ffffff', 2.2), // top fill
  softBox([0.05, -0.9, 0.6], 11, 9, 5, '#ffcfa6', 0.9), // floor bounce
];

const TOP: Radiance = [0.62, 0.66, 0.74];
const MIDDLE: Radiance = [0.36, 0.34, 0.36];
const LOW: Radiance = [0.5, 0.4, 0.35];

const smooth = (a: number, b: number, t: number): number => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

/** Light that arrives from a direction (unit vector, +y up, +z towards the camera). */
export function studioLight(direction: Radiance): Radiance {
  const y = direction[1];
  const far = y > 0 ? TOP : LOW;
  const k = y > 0 ? smooth(0, 0.9, y) : smooth(0, 0.5, -y);
  const out = MIDDLE.map((m, i) => m + (far[i] - m) * k) as Radiance;
  for (const box of BOXES) {
    const facing = dot(direction, box.normal);
    if (facing <= 0.05) continue;
    const reach = box.distance / facing;
    const u = Math.abs(dot(direction, box.right)) * reach;
    const v = Math.abs(dot(direction, box.up)) * reach;
    const edge = 0.35;
    const inside = (1 - smooth(box.half[0] - edge, box.half[0] + edge, u)) * (1 - smooth(box.half[1] - edge, box.half[1] + edge, v));
    if (inside > 0) for (let i = 0; i < 3; i++) out[i] += (box.color[i] - out[i]) * inside;
  }
  return out;
}

/** Direction of a pixel of an equirectangular picture; the middle of the picture is -z, as in the engine. */
function directionOf(u: number, v: number): Radiance {
  const around = (u - 0.5) * Math.PI * 2;
  const down = v * Math.PI;
  return [Math.sin(down) * Math.sin(around), Math.cos(down), -Math.sin(down) * Math.cos(around)];
}

/** RGB floats, row by row from the top. */
export function studioPicture(width: number, height: number): Float32Array {
  const out = new Float32Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // a few samples per pixel keep the edges of the soft boxes smooth
      for (const [sx, sy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
        const light = studioLight(directionOf((x + sx) / width, (y + sy) / height));
        for (let i = 0; i < 3; i++) out[(y * width + x) * 3 + i] += light[i] / 4;
      }
    }
  }
  return out;
}

/** Radiance file (.hdr) for the engine: flat RGBE pixels. */
export function writeRadiance(width: number, height: number, strength = 1): Uint8Array {
  const picture = studioPicture(width, height);
  const head = new TextEncoder().encode(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`);
  const out = new Uint8Array(head.length + width * height * 4);
  out.set(head);
  for (let i = 0; i < width * height; i++) {
    const rgb = [0, 1, 2].map((k) => picture[i * 3 + k] * strength);
    const largest = Math.max(...rgb, 1e-9);
    const exponent = Math.ceil(Math.log2(largest) + 1e-9);
    const scale = 256 / 2 ** exponent;
    out.set([...rgb.map((c) => Math.min(255, Math.floor(c * scale))), exponent + 128], head.length + i * 4);
  }
  return out;
}
