/** Accompaniment figures that follow a chord chart. */
import type { ChordSpan } from './chords.ts';
import { voicings } from './chords.ts';
import type { Note } from './notes.ts';

const SIGNS: Record<string, number> = { '!': 0.8, '?': 0.42 };

const nearest = (pitchClass: number, midi: number): number => {
  const up = (((pitchClass - midi) % 12) + 12) % 12;
  return midi + (up > 6 ? up - 12 : up);
};

export interface FigureOptions {
  /** Beats per token. */
  step: number;
  voices: number;
  low: number;
  high: number;
  /** Beats each note is held, at most until the chord changes. Default: until the next token. */
  hold?: number;
  force?: number;
  /** Where the bass note `b` sits. */
  bassNear?: number;
}

/**
 * Plays a figure over every chord. Tokens: `1` to `9` = voice of the chord from low to high (above the last voice the
 * figure goes on an octave higher), `b` = bass note, `f` = its fifth, `.` = rest, `1+3` = together, `!` strong, `?` soft.
 * The figure starts again with every bar, so `beatsPerBar` decides how much of it is used.
 */
export function figure(spans: readonly ChordSpan[], text: string, beatsPerBar: number, options: FigureOptions): Note[] {
  const bars = text.split('|').map((bar) => bar.trim().split(/\s+/));
  const { step, force = 0.55, bassNear = 48 } = options;
  const shapes = voicings(spans, options.voices, options.low, options.high);
  const total = spans[spans.length - 1]!.at + spans[spans.length - 1]!.length;
  const out: Note[] = [];
  for (let k = 0; k * step < total - 1e-6; k++) {
    const at = k * step;
    const bar = Math.floor(at / beatsPerBar + 1e-9);
    const tokens = bars[bar % bars.length]!;
    const token = tokens[Math.round((at - bar * beatsPerBar) / step) % tokens.length]!;
    if (token === '.') continue;
    const index = spans.findIndex((s) => at >= s.at - 1e-6 && at < s.at + s.length - 1e-6);
    const { chord } = spans[index]!;
    const shape = shapes[index]!;
    for (const part of token.split('+')) {
      const sign = part.slice(-1);
      const name = SIGNS[sign] ? part.slice(0, -1) : part;
      const strength = (SIGNS[sign] ?? 0.6) * (force / 0.6);
      let midi: number;
      if (name === 'b') midi = nearest(chord.bass, bassNear);
      else if (name === 'f') midi = nearest((chord.root + 7) % 12, bassNear + 5);
      else {
        const voice = Number(name) - 1;
        if (Number.isNaN(voice)) throw new Error(`Cannot read "${part}" in the figure "${text}"`);
        midi = shape[voice % shape.length]! + 12 * Math.floor(voice / shape.length);
      }
      // a pianist changes the pedal with the harmony
      const left = spans[index]!.at + spans[index]!.length - at;
      out.push({ at, length: Math.min(options.hold ?? step, left), midi, force: strength });
    }
  }
  return out;
}

/** Long chords, one per span. `lift` makes the voices enter one after the other, in beats. */
export function pad(
  spans: readonly ChordSpan[],
  voices: number,
  low: number,
  high: number,
  force = 0.5,
  lift = 0,
): Note[] {
  const shapes = voicings(spans, voices, low, high);
  const out: Note[] = [];
  spans.forEach((span, i) => {
    for (const [v, midi] of shapes[i]!.entries()) {
      // a voice that stays is held, as real singers do
      const before = out.find((n) => n.midi === midi && Math.abs(n.at + n.length - span.at) < 1e-6);
      if (before) before.length += span.length;
      else out.push({ at: span.at + v * lift, length: span.length - v * lift, midi, force });
    }
  });
  return out;
}

/**
 * A bass line. Tokens per step: `r` root, `5` fifth below or above, `3` third, `8` octave, `a` a step that leads into the
 * next chord, `.` silence, `_` hold.
 */
export function bass(
  spans: readonly ChordSpan[],
  text: string,
  beatsPerBar: number,
  step: number,
  near = 38,
  force = 0.6,
): Note[] {
  const bars = text.split('|').map((bar) => bar.trim().split(/\s+/));
  const total = spans[spans.length - 1]!.at + spans[spans.length - 1]!.length;
  /** How many chords contain this pitch: the more, the more it belongs to the key. */
  const belongs = (midi: number): number => spans.filter((s) => s.chord.tones.includes(((midi % 12) + 12) % 12)).length;
  const out: Note[] = [];
  let last = near;
  for (let k = 0; k * step < total - 1e-6; k++) {
    const at = k * step;
    const bar = Math.floor(at / beatsPerBar + 1e-9);
    const tokens = bars[bar % bars.length]!;
    const token = tokens[Math.round((at - bar * beatsPerBar) / step) % tokens.length]!;
    if (token === '_') {
      if (out.length) out[out.length - 1]!.length += step;
      continue;
    }
    if (token === '.') continue;
    const index = spans.findIndex((s) => at >= s.at - 1e-6 && at < s.at + s.length - 1e-6);
    const { chord } = spans[index]!;
    const home = nearest(chord.bass, Math.round((near * 2 + last) / 3));
    const root = home < near - 7 ? home + 12 : home > near + 9 ? home - 12 : home;
    let midi = root;
    if (token === '5') midi = nearest((chord.root + 7) % 12, root + (root > near ? -5 : 7));
    else if (token === '3') midi = nearest(chord.tones[0]!, root + 4);
    else if (token === '8') midi = root + 12;
    else if (token === 'a') {
      const next = spans[(index + 1) % spans.length]!.chord;
      const target = nearest(next.bass, root);
      const side = target >= root ? -1 : 1;
      midi = target + side * (belongs(target + 2 * side) > belongs(target + side) ? 2 : 1);
    } else if (token !== 'r') throw new Error(`Cannot read "${token}" in the bass "${text}"`);
    out.push({ at, length: step, midi, force: token === 'a' ? force * 0.85 : force });
    last = root;
  }
  return out;
}
