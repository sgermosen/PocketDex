/** Felt piano and electric piano. */

import type { Mono, Stereo } from '../dsp/basics.ts';
import { cents, clamp, decayPerSample, gain, mix, SAMPLE_RATE, samples, scale, stereo, TAU } from '../dsp/basics.ts';
import { lowpass } from '../dsp/filters.ts';
import { ring } from '../dsp/modes.ts';
import type { Instrument } from './instrument.ts';
import { noteByNote, release, spread } from './instrument.ts';
import { knock, loud } from './struck.ts';

/** The same level for both channels, measured together, so that the stereo picture stays. */
function evenPair(sound: Stereo, target: number): void {
  const n = Math.min(sound.left.length, samples(0.25));
  let sum = 0;
  for (let i = 0; i < n; i++) sum += sound.left[i]! ** 2 + sound.right[i]! ** 2;
  const factor = target / Math.max(1e-9, Math.sqrt(sum / (2 * samples(0.25))));
  for (const side of [sound.left, sound.right]) for (let i = 0; i < side.length; i++) side[i]! *= factor;
}

/**
 * A small upright with a strip of felt between hammers and strings: no brilliance, a lot of breath and wood.
 * Every partial is two strings that slowly drift apart, which makes the tone bloom and then linger.
 */
export const feltPiano: Instrument = noteByNote((note, hz, random) => {
  const life = clamp(7.5 * (262 / hz) ** 0.55, 1.2, 11);
  const held = note.length;
  const seconds = Math.min(6, life, held + 0.45);
  const out = stereo(seconds);
  const stiff = 0.00035 * (hz / 262) ** 1.1;
  // felt: each octave above 500 Hz loses this many decibels
  const dark = mix(15, 10.5, note.force);
  const strike = 0.118 * random.between(0.97, 1.03);
  const contact = mix(0.0045, 0.0022, note.force);
  const left: Array<{ hertz: number; level: number; ring: number }> = [];
  const right: typeof left = [];
  for (let n = 1; n <= 20; n++) {
    const f = n * hz * Math.sqrt(1 + stiff * n * n);
    if (f > 7500) break;
    const comb = Math.abs(Math.sin(Math.PI * n * strike)) / Math.sin(Math.PI * strike);
    const level = comb * n ** -0.75 * gain(-dark * Math.max(0, Math.log2(f / 500))) * gain(random.around(0, 1.1));
    if (level < 2e-4) continue;
    const quick = life / (1 + 0.35 * (n - 1) + f / 2600);
    const apart = random.between(0.12, 0.42);
    const side = random.between(0.35, 0.65);
    left.push({ hertz: f - apart * 0.5, level: level * (1 - side) * 1.6, ring: quick * 0.55 });
    right.push({ hertz: f + apart * 0.5, level: level * side * 1.6, ring: quick * 0.55 });
    left.push({ hertz: f + apart * 0.7, level: level * 0.22 * side, ring: quick * 1.5 });
    right.push({ hertz: f - apart * 0.3, level: level * 0.22 * (1 - side), ring: quick * 1.5 });
  }
  ring(out.left, left, contact);
  ring(out.right, right, contact);
  evenPair(out, 0.1);
  for (const side of [out.left, out.right]) {
    // the frame, the key bed and the felt: half of the charm of a piano recorded from very close
    knock(side, 92 * random.between(0.9, 1.1), 0.8, 0.014, 34, random);
    knock(side, 230 * random.between(0.9, 1.1), 1, 0.01, 18, random);
    knock(side, 950 * random.between(0.9, 1.1), 0.8, 0.0045, 9, random);
    release(side, held, 0.28);
    scale(side, loud(note.force));
  }
  return { sound: out, pan: spread(note.midi, 0.35) };
});

/** Tines, a pickup and a warm amplifier, two operators of frequency modulation each. The tremolo walks between the ears. */
export const electricPiano: Instrument = noteByNote((note, hz, random) => {
  const life = clamp(5.5 * (262 / hz) ** 0.4, 1, 8);
  const seconds = Math.min(6, note.length + 0.35, life);
  const tone: Mono = new Float32Array(samples(seconds));
  const w = (TAU * hz) / SAMPLE_RATE;
  const apart = cents(random.between(0.8, 1.8));
  const fall = decayPerSample(life);
  const calm = decayPerSample(1.1 * (262 / hz) ** 0.3);
  const tine = decayPerSample(0.35);
  const bell = 14 * hz < 14_000 ? 14 : 7;
  let level = 1;
  let growl = mix(0.35, 1.25, note.force);
  let ding = mix(0.05, 0.22, note.force) * clamp((13_000 - bell * hz) / 6000, 0, 1);
  for (let i = 0; i < tone.length; i++) {
    const body = Math.sin(w * i + (growl + 0.22) * Math.sin(w * i));
    const second = Math.sin(w * apart * i + 0.5 * growl * Math.sin(2 * w * i));
    const bright = Math.sin(w * i + ding * 4 * Math.sin(bell * w * i));
    tone[i] = level * (0.62 * body + 0.3 * second + 0.34 * bright);
    level *= fall;
    growl *= calm;
    ding *= tine;
  }
  for (let i = 0; i < Math.min(tone.length, 90); i++) tone[i]! *= 0.5 - 0.5 * Math.cos((Math.PI * i) / 90);
  lowpass(tone, 5200, 0.6);
  knock(tone, 300, 1, 0.02, 9, random);
  release(tone, note.length, 0.16);
  const out = stereo(seconds);
  const phase = random.next() * TAU;
  const speed = (TAU * 3.7) / SAMPLE_RATE;
  for (let i = 0; i < tone.length; i++) {
    const sway = 0.22 * Math.sin(speed * i + phase);
    out.left[i] = tone[i]! * (1 + sway);
    out.right[i] = tone[i]! * (1 - sway);
  }
  evenPair(out, 0.1);
  for (const side of [out.left, out.right]) scale(side, loud(note.force));
  return { sound: out, pan: spread(note.midi, 0.25) };
});
