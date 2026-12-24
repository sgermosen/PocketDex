/** Small number helpers of the stage. World axes: x = east, y = up, z = south, one unit = one metre. */
export type V3 = [x: number, y: number, z: number];

export const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const smooth = (from: number, to: number, value: number): number => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Share of the way to go in this frame so that the rest halves every `halfLife` seconds, whatever the frame rate is. */
export const ease = (halfLife: number, dt: number): number => (halfLife <= 0 ? 1 : 1 - 2 ** (-dt / halfLife));

/** Shortest way from one compass angle to another, -180 to 180. */
export const turnBetween = (from: number, to: number): number => ((((to - from) % 360) + 540) % 360) - 180;
export const easeAngle = (from: number, to: number, share: number): number => from + turnBetween(from, to) * share;

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scaled = (a: V3, factor: number): V3 => [a[0] * factor, a[1] * factor, a[2] * factor];
export const distance = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The same key always gives the same numbers: scenery stands where it stood last time. */
export function seeded(key: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < key.length; i++) state = Math.imul(state ^ key.charCodeAt(i), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pops up, swings a little over and settles at 1. */
export const pop = (t: number): number => {
  const x = clamp(t, 0, 1) - 1;
  return 1 + 2.7 * x * x * x + 1.7 * x * x;
};
