/** Where the phone looks: from its orientation in space to a calm compass direction. */

/** Radians, as expo-sensors delivers them: alpha around the vertical axis, beta = pitch, gamma = roll. */
export interface Rotation {
  alpha: number;
  beta: number;
  gamma: number;
}
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}
/** What alpha 0 means. Android: the top edge looks north. iOS: the right edge does (xMagneticNorthZVertical). */
export type Frame = 'top-north' | 'right-north';

const DEG = 180 / Math.PI;
export const circle = (deg: number): number => ((deg % 360) + 360) % 360;
/** Shortest turn from a to b, -180..180. */
export const turnBetween = (a: number, b: number): number => ((((b - a) % 360) + 540) % 360) - 180;

/**
 * A phone that lies flat looks where its top edge points, an upright phone where its back camera points; in between
 * both agree. Weights: the top edge counts while the screen looks up, the camera counts the more the top is raised.
 * `top` and `back` are [east, north] parts of these two directions, `topUp` and `screenUp` their height (-1..1).
 */
function lookingAt(top: [number, number], back: [number, number], topUp: number, screenUp: number): number | null {
  const level = Math.sqrt(Math.max(0, 1 - topUp * topUp));
  const a = level * Math.min(1, Math.max(0, 4 * screenUp));
  const b = Math.max(0, topUp);
  let east = a * top[0] + b * back[0];
  let north = a * top[1] + b * back[1];
  // held sideways or over the head: only the camera is left, and straight up it has no direction either
  if (Math.hypot(east, north) < 0.2) [east, north] = back;
  return Math.hypot(east, north) < 0.2 ? null : circle(DEG * Math.atan2(east, north));
}

/** Compass direction of the view, 0 = north, clockwise. null while the phone looks at the sky or the floor. */
export function headingOf({ alpha, beta, gamma }: Rotation, frame: Frame): number | null {
  const [sa, ca] = [Math.sin(alpha), Math.cos(alpha)];
  const [sb, cb] = [Math.sin(beta), Math.cos(beta)];
  const [sg, cg] = [Math.sin(gamma), Math.cos(gamma)];
  // device axes in the world of the sensor (z up): R = Rz(alpha) * Rx(beta) * Ry(gamma)
  const top = { x: -sa * cb, y: ca * cb };
  const back = { x: -sg * ca - sb * cg * sa, y: -sg * sa + sb * cg * ca };
  // Android: x = east, y = north. iOS: x = north, y = west.
  const ground = (v: { x: number; y: number }): [number, number] => (frame === 'top-north' ? [v.x, v.y] : [-v.y, v.x]);
  return lookingAt(ground(top), ground(back), sb, cb * cg);
}

/**
 * The same from "up" and the magnetic field for phones without a gyroscope.
 * Device axes: x = right edge, y = top edge, z = out of the screen.
 */
export function headingFromField(up: Vec3, field: Vec3): number | null {
  const norm = Math.hypot(up.x, up.y, up.z);
  if (norm < 0.1) return null;
  const u = { x: up.x / norm, y: up.y / norm, z: up.z / norm };
  // the field points north and down: field x up = east, up x east = north
  const e = { x: field.y * u.z - field.z * u.y, y: field.z * u.x - field.x * u.z, z: field.x * u.y - field.y * u.x };
  const strength = Math.hypot(e.x, e.y, e.z);
  if (strength < 1) return null;
  const n = { y: u.z * e.x - u.x * e.z, z: u.x * e.y - u.y * e.x };
  return lookingAt([e.y / strength, n.y / strength], [-e.z / strength, -n.z / strength], u.y, u.z);
}

/**
 * Takes the nerves out of the compass: small jitter moves slowly, a real turn is followed at once.
 * Works on the circle, so 359 -> 1 is two degrees.
 */
export class HeadingFilter {
  private value: number | null = null;
  private at = 0;
  private told: number | null = null;
  private readonly tellDeg: number;

  /** `tellDeg`: smaller changes than this are not worth a new picture. */
  constructor(tellDeg = 1) {
    this.tellDeg = tellDeg;
  }

  /** The new direction, or null when it has not really changed. */
  push(heading: number, t: number): number | null {
    if (this.value === null || t - this.at > 2_000) {
      this.value = circle(heading);
    } else {
      const turn = turnBetween(this.value, heading);
      // time constant 0.35 s for a trembling hand, 0.08 s for a quick turn
      const constant = 350 - 270 * Math.min(1, Math.abs(turn) / 45);
      this.value = circle(this.value + turn * (1 - Math.exp(-Math.max(1, t - this.at) / constant)));
    }
    this.at = t;
    if (this.told !== null && Math.abs(turnBetween(this.told, this.value)) < this.tellDeg) return null;
    this.told = this.value;
    return this.value;
  }
}

/** Mean direction of several samples, null for none. */
export function meanHeading(headings: readonly number[]): number | null {
  if (!headings.length) return null;
  let [x, y] = [0, 0];
  for (const h of headings) {
    x += Math.sin(h / DEG);
    y += Math.cos(h / DEG);
  }
  return Math.hypot(x, y) < 1e-6 ? headings.at(-1)! : circle(DEG * Math.atan2(x, y));
}
