/** Mixes the parts of a piece by loudness instead of by faders, adds the room and finishes the loop. */
import type { Mono, Stereo } from '../dsp/basics.ts';
import { gain, panGains, SAMPLE_RATE, samples, scale, stereoOf } from '../dsp/basics.ts';
import { compress, levelOf, limit, warm } from '../dsp/dynamics.ts';
import { applyFilter, highpass, highShelf, lowpass } from '../dsp/filters.ts';
import { loudnessOf } from '../dsp/loudness.ts';
import { Random } from '../dsp/random.ts';
import { chorus, echo, reverb, widen, wobble } from '../dsp/space.ts';
import { towardsWarm } from './balance.ts';
import type { Feel } from './perform.ts';
import { perform } from './perform.ts';
import type { Part, Piece } from './piece.ts';

/** Every music file has this loudness. */
export const MUSIC_LUFS = -18;
/** Both layers of a globe together stay below full scale. */
const CEILING = { theme: -4.6, wonder: -8 } as const;
const LEAD_LUFS = -24;
/** Longest tail of a single note. */
const TAIL = 7;

export const beatsOf = (piece: Piece): number => piece.bars * piece.beatsPerBar;
export const lengthOf = (piece: Piece): number => Math.round(((beatsOf(piece) * 60) / piece.bpm) * SAMPLE_RATE);

function feelOf(piece: Piece): Feel {
  return {
    beatsPerBar: piece.beatsPerBar,
    beats: beatsOf(piece),
    seconds: lengthOf(piece) / SAMPLE_RATE,
    swing: piece.swing ?? 0.5,
    rubato: piece.rubato ?? 0,
    phrase: piece.phrase,
  };
}

/** Runs a filter as if the loop had already been playing. */
export function around(buffer: Mono, change: (extended: Mono) => Mono, seconds = 0.4): Mono {
  const before = Math.min(buffer.length, samples(seconds));
  const extended = new Float32Array(before + buffer.length);
  extended.set(buffer.subarray(buffer.length - before), 0);
  extended.set(buffer, before);
  buffer.set(change(extended).subarray(before, before + buffer.length));
  return buffer;
}

/** One part, dry, exactly one loop long: what rings beyond the end is added to the beginning. */
export function renderPart(piece: Piece, name: string, part: Part): Stereo {
  const length = lengthOf(piece);
  const random = new Random(`${piece.title}/${name}`);
  const notes = perform(
    part.notes,
    feelOf(piece),
    { loose: part.loose ?? 0.007, sings: part.sings ?? false },
    random.fork('hands'),
  );
  const played = part.play(notes, length / SAMPLE_RATE + TAIL, random.fork('sound'));
  const out = stereoOf(length);
  for (const side of ['left', 'right'] as const) {
    const source = played[side];
    for (let i = 0; i < source.length; i++) out[side][i % length]! += source[i]!;
    around(out[side], (b) => {
      if (part.lowCut) highpass(b, part.lowCut, 0.7);
      if (part.highCut) lowpass(b, part.highCut, 0.6);
      return b;
    });
  }
  if (part.width !== undefined) widen(out, part.width);
  const loudness = loudnessOf(out);
  const [l, r] = panGains(part.pan ?? 0);
  const factor = loudness > -70 ? gain(LEAD_LUFS + part.level - loudness) : 0;
  scale(out.left, factor * l);
  scale(out.right, factor * r);
  return part.chorus ? chorus(out, part.chorus, true) : out;
}

function addScaled(target: Stereo, source: Stereo, factor: number): void {
  for (let i = 0; i < target.left.length; i++) {
    target.left[i]! += source.left[i]! * factor;
    target.right[i]! += source.right[i]! * factor;
  }
}

/** Renders one layer of a piece as a perfect loop at MUSIC_LUFS. */
export function renderLayer(piece: Piece, layer: 'theme' | 'wonder'): Stereo {
  const parts = layer === 'theme' ? piece.parts : (piece.wonder ?? {});
  const length = lengthOf(piece);
  const dry = stereoOf(length);
  const toRoom = stereoOf(length);
  const toEcho = stereoOf(length);
  let echoes = false;
  for (const [name, part] of Object.entries(parts)) {
    const sound = renderPart(piece, name, part);
    addScaled(dry, sound, 1);
    addScaled(toRoom, sound, part.room ?? 0.3);
    if (part.echo) {
      addScaled(toEcho, sound, part.echo);
      echoes = true;
    }
  }
  if (echoes) {
    const { beats, feedback } = piece.echo ?? { beats: 0.75, feedback: 0.35 };
    const repeats = echo(toEcho, (beats * 60) / piece.bpm, feedback, true);
    addScaled(dry, repeats, 1);
    addScaled(toRoom, repeats, 0.4);
  }
  for (const side of [toRoom.left, toRoom.right]) around(side, (b) => lowpass(highpass(b, 190, 0.6), 8500, 0.6));
  addScaled(dry, reverb(toRoom, piece.room, true), 1);
  return finish(dry, piece, layer);
}

/** Glue, warmth, loudness, safety. */
function finish(sound: Stereo, piece: Piece, layer: 'theme' | 'wonder'): Stereo {
  const ceiling = CEILING[layer];
  level(sound, MUSIC_LUFS);
  for (const side of [sound.left, sound.right]) {
    around(side, (b) => highpass(b, 38, 0.7));
    warm(side, piece.warmth ?? 0.25, true);
  }
  // the extra layer leaves the bass to the theme below it
  towardsWarm(sound, layer === 'theme' ? 0 : 500, (side, k) => around(side, (b) => applyFilter(b, k)));
  if (piece.shine) for (const side of [sound.left, sound.right]) around(side, (b) => highShelf(b, 5000, piece.shine!));
  compress(sound, { threshold: -19, ratio: 1.7, attack: 0.03, release: 0.28 }, true);
  const moved = piece.wobble ? wobble(sound, piece.wobble[0], piece.wobble[1], true) : sound;
  level(moved, MUSIC_LUFS);
  if (levelOf(moved) > ceiling) {
    limit(moved, ceiling, true);
    level(moved, MUSIC_LUFS);
    limit(moved, ceiling, true);
  }
  return moved;
}

function level(sound: Stereo, target: number): void {
  const factor = gain(target - loudnessOf(sound));
  scale(sound.left, factor);
  scale(sound.right, factor);
}
