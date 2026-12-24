/** Rooms, echoes and width. Everything here can run in circles, so that the end of a loop flows into its start. */
import type { Mono, Stereo } from './basics.ts';
import { decayPerSample, SAMPLE_RATE, samples, stereoOf, TAU } from './basics.ts';
import { around, highpass, lowpass } from './filters.ts';

export interface Room {
  /** Seconds until the tail is 60 dB quieter. */
  tail: number;
  /** 0.4 = living room, 1 = hall, 1.6 = library without a roof. */
  size: number;
  /** Above this frequency the tail dies much sooner. Low = soft furniture. */
  damping: number;
  /** Pause before the room answers, in seconds. */
  delay: number;
}

const LINES = 16;
const LENGTHS = [1117, 1277, 1361, 1493, 1613, 1741, 1877, 1999, 2137, 2281, 2411, 2557, 2699, 2837, 2999, 3163];
const DIFFUSERS = [113, 197, 337, 491];

/**
 * Feedback delay network: sixteen echoes that are mixed into each other with every trip. A few of them breathe a little,
 * so that no metallic tone can build up. `loop` = the input repeats for ever, and so does the output.
 */
export function reverb(input: Stereo, room: Room, loop: boolean): Stereo {
  const length = input.left.length;
  const before = loop ? Math.min(length, samples(room.tail * 1.6)) : 0;
  const out = stereoOf(length);
  const pre = samples(room.delay);
  const lengths = LENGTHS.map((l) => Math.round(l * room.size));
  const extra = 24;
  const size = 1 << Math.ceil(Math.log2(Math.max(...lengths) + extra * 2 + 4));
  const mask = size - 1;
  const lines = lengths.map(() => new Float64Array(size));
  const keep = lengths.map((l) => decayPerSample(room.tail) ** l);
  const k = 1 - Math.exp((-TAU * room.damping) / SAMPLE_RATE);
  const low = new Float64Array(LINES);
  const v = new Float64Array(LINES);
  // whole numbers of breaths per loop keep the joint silent
  const breaths = lengths.map((_, i) => {
    const hertz = 0.23 + 0.061 * i;
    return loop
      ? (Math.max(1, Math.round((hertz * length) / SAMPLE_RATE)) * TAU) / length
      : (hertz * TAU) / SAMPLE_RATE;
  });
  const left = new Diffuser(DIFFUSERS.map((d) => Math.round(d * Math.min(1.2, room.size + 0.2))));
  const right = new Diffuser(DIFFUSERS.map((d) => Math.round((d + 23) * Math.min(1.2, room.size + 0.2))));
  const depth = lengths.map((_, i) => (i % 2 ? 0 : 7));
  const offset = new Float64Array(LINES);
  const slope = new Float64Array(LINES);
  const block = 32;

  for (let n = -before; n < length; n++) {
    if ((n + before) % block === 0) {
      for (let i = 0; i < LINES; i++) {
        if (!depth[i]) continue;
        const now = depth[i]! * Math.sin(breaths[i]! * n + i);
        offset[i] = now;
        slope[i] = (depth[i]! * Math.sin(breaths[i]! * (n + block) + i) - now) / block;
      }
    }
    let at = n - pre;
    if (loop) at = ((at % length) + length) % length;
    const inLeft = left.next(at >= 0 ? input.left[at]! : 0);
    const inRight = right.next(at >= 0 ? input.right[at]! : 0);
    const write = (n + before) & mask;
    let l = 0;
    let r = 0;
    for (let i = 0; i < LINES; i++) {
      const line = lines[i]!;
      let y: number;
      if (depth[i]) {
        const d = lengths[i]! + extra + offset[i]!;
        offset[i]! += slope[i]!;
        const whole = Math.floor(d);
        const f = d - whole;
        const a = line[(write - whole) & mask]!;
        y = a + (line[(write - whole - 1) & mask]! - a) * f;
      } else {
        y = line[(write - lengths[i]!) & mask]!;
      }
      low[i]! += (y - low[i]!) * k;
      // the treble keeps a third of its energy per second compared with the rest
      y = (low[i]! + (y - low[i]!) * 0.35) * keep[i]!;
      v[i] = y;
      if (i & 1) r += i & 2 ? y : -y;
      else l += i & 2 ? y : -y;
    }
    // fast Walsh-Hadamard transform: every echo feeds every other one, no energy is won or lost
    for (let h = 1; h < LINES; h <<= 1) {
      for (let i = 0; i < LINES; i += h << 1) {
        for (let j = i; j < i + h; j++) {
          const a = v[j]!;
          const b = v[j + h]!;
          v[j] = a + b;
          v[j + h] = a - b;
        }
      }
    }
    for (let i = 0; i < LINES; i++) lines[i]![write] = v[i]! * 0.25 + (i & 1 ? inRight : inLeft) * (i & 4 ? -0.3 : 0.3);
    if (n >= 0) {
      out.left[n] = l * 0.5;
      out.right[n] = r * 0.5;
    }
  }
  return out;
}

/** A row of short all-pass echoes that turns one click into a soft burst. */
class Diffuser {
  readonly #lines: Float64Array[];
  readonly #at: number[];

  constructor(lengths: number[]) {
    this.#lines = lengths.map((l) => new Float64Array(Math.max(1, l)));
    this.#at = lengths.map(() => 0);
  }

  next(x: number): number {
    let y = x;
    for (let i = 0; i < this.#lines.length; i++) {
      const line = this.#lines[i]!;
      const at = this.#at[i]!;
      const old = line[at]!;
      const into = y + old * 0.62;
      line[at] = into;
      y = old - into * 0.62;
      this.#at[i] = at + 1 === line.length ? 0 : at + 1;
    }
    return y;
  }
}

/** Reads between the samples of a buffer, in circles when `loop` is set. */
export function readAt(buffer: Mono, position: number, loop: boolean): number {
  const n = buffer.length;
  const i = Math.floor(position);
  const f = position - i;
  const at = (k: number): number => (loop ? buffer[((k % n) + n) % n]! : (buffer[k] ?? 0));
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}

/** Three slightly moving copies: turns one voice into a soft group. `amount` 0 to 1. */
export function chorus(sound: Stereo, amount: number, loop: boolean, hertz = 0.55): Stereo {
  const n = sound.left.length;
  const out = stereoOf(n);
  const w = loop ? (Math.max(1, Math.round((hertz * n) / SAMPLE_RATE)) * TAU) / n : (hertz * TAU) / SAMPLE_RATE;
  const base = samples(0.013);
  const depth = samples(0.0026);
  for (let i = 0; i < n; i++) {
    const a = readAt(sound.left, i - base - depth * Math.sin(w * i), loop);
    const b = readAt(sound.right, i - base * 1.31 - depth * Math.sin(w * i + 2.1), loop);
    const c = readAt(sound.left, i - base * 1.62 - depth * Math.sin(w * i + 4.2), loop);
    out.left[i] = sound.left[i]! + amount * (0.6 * a + 0.35 * c);
    out.right[i] = sound.right[i]! + amount * (0.6 * b - 0.35 * c);
  }
  return out;
}

/** Soft echoes that jump from side to side and get darker, like a worn tape loop. */
export function echo(sound: Stereo, seconds: number, feedback: number, loop: boolean): Stereo {
  const n = sound.left.length;
  const step = samples(seconds);
  const out = stereoOf(n);
  let l: Mono = sound.left.slice();
  let r: Mono = sound.right.slice();
  let level = 1;
  while (level * feedback > 0.02) {
    level *= feedback;
    [l, r] = [shifted(r, step, loop), shifted(l, step, loop)];
    for (const side of [l, r]) {
      const darker = (tape: Mono): Mono => highpass(lowpass(tape, 3200, 0.6), 180, 0.6);
      if (loop) around(side, darker);
      else darker(side);
    }
    for (let i = 0; i < n; i++) {
      out.left[i]! += l[i]! * level;
      out.right[i]! += r[i]! * level;
    }
  }
  return out;
}

function shifted(buffer: Mono, by: number, loop: boolean): Mono {
  const n = buffer.length;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const from = i - by;
    out[i] = from >= 0 ? buffer[from]! : loop ? buffer[((from % n) + n) % n]! : 0;
  }
  return out;
}

/** 0 = mono, 1 = as it is, 1.5 = wider. */
export function widen(sound: Stereo, width: number): Stereo {
  for (let i = 0; i < sound.left.length; i++) {
    const middle = (sound.left[i]! + sound.right[i]!) * 0.5;
    const side = (sound.left[i]! - sound.right[i]!) * 0.5 * width;
    sound.left[i] = middle + side;
    sound.right[i] = middle - side;
  }
  return sound;
}

/** The slow and the quick wobble of an old tape or record, in cents. */
export function wobble(sound: Stereo, slowCents: number, quickCents: number, loop: boolean): Stereo {
  const n = sound.left.length;
  const out = stereoOf(n);
  const turns = (hertz: number): number =>
    loop ? (Math.max(1, Math.round((hertz * n) / SAMPLE_RATE)) * TAU) / n : (hertz * TAU) / SAMPLE_RATE;
  const parts = [
    { w: turns(0.55), cents: slowCents, phase: 0 },
    { w: turns(1.1), cents: slowCents * 0.35, phase: 1.3 },
    { w: turns(6.3), cents: quickCents, phase: 0.4 },
  ].map((p) => ({ ...p, depth: (p.cents * Math.LN2) / 1200 / p.w }));
  const middle = parts.reduce((sum, p) => sum + p.depth, 0) + 2;
  for (let i = 0; i < n; i++) {
    let position = i - middle;
    for (const p of parts) position += p.depth * Math.sin(p.w * i + p.phase);
    out.left[i] = readAt(sound.left, position, loop);
    out.right[i] = readAt(sound.right, position, loop);
  }
  return out;
}
