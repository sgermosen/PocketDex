/**
 * Nobody can listen to two hundred and fifty sounds after every change. These rules listen instead, and the build
 * fails when one of them is broken. The numbers come from recordings of real instruments and from mixes that we like.
 */
import { FRAME, gain, SAMPLE_RATE } from './dsp/basics.ts';
import { EFFECTS } from './effects/index.ts';
import type { Made } from './files/make.ts';
import { fileName, isMusic, isWonder, variationsOf } from './files/render.ts';
import type { AudioEntry, AudioId, MusicId, SoundId } from './ids.ts';
import { GLOBE_MUSIC_IDS, MUSIC_IDS, SOUND_IDS, wonderOf } from './ids.ts';
import { hasPitch } from './instruments/names.ts';
import type { BandLevel } from './mix/balance.ts';
import { balanceOf, together, WARM_CURVE } from './mix/balance.ts';
import { lengthOf, MUSIC_LUFS } from './mix/mixer.ts';
import type { Part } from './mix/piece.ts';
import { MUSIC } from './music/index.ts';
import { checkHarmony } from './score/check.ts';

export interface Problem {
  id: string;
  text: string;
}

/** The whole folder travels inside the app. */
export const MOST_BYTES = 14_000_000;

const MUSIC_RULES = {
  /** Seconds of one loop. */
  shortest: 45,
  longest: 90,
  loudness: 0.7,
  /** Decibels that an octave may be away from the warm curve. */
  corridor: { 63: 11, 125: 8, 250: 6, 500: 5, 1000: 5, 2000: 6, 4000: 8, 8000: 10 } as Record<number, number>,
  harshness: -11,
  correlation: 0.2,
  monoLoss: 2,
  gap: 0.35,
  /** Share of all played time that belongs to the chord. */
  chordNotes: 0.9,
};
const EFFECT_RULES = {
  longest: 8,
  level: 1,
  /** A touch has to answer at once. */
  quietStart: 0.06,
  gap: 0.3,
  /** The part between 2 and 5 kHz, where ears are most sensitive, stays below the music: level + harshness. */
  sting: -20.5,
};
/** For everything: decibels, or edges at the seam in multiples of the edges around it. */
const RULES = { offset: -50, seam: 15, codingNoise: -8 };
/** The game goes to sleep first: the only piece without any sparkle. */
const DARK: ReadonlySet<AudioId> = new Set<MusicId>(['lullaby']);

/** Made of cracks, or of hard things that hit each other. A search for clicks would find nothing but these. */
const CRACKLING: ReadonlySet<AudioId> = new Set<SoundId>([
  'buttons-in-jar',
  'footstep-path',
  ...(['campfire-crackle', 'wick-wakes', 'wick-talks', 'lantern-lit', 'pot-hatch', 'peek-out'] as const),
  ...(['feed-munch', 'cheer-snack', 'emote-snack', 'grumble', 'voice-grumpy'] as const),
]);

const named = (parts: Record<string, Part>) =>
  Object.entries(parts).map(([name, part]) => ({ name, notes: part.notes, pitched: hasPitch(part.play) }));

/** Reads the notes of every piece like a strict but friendly teacher of harmony. */
export function checkNotes(ids: readonly MusicId[] = MUSIC_IDS): Problem[] {
  return ids
    .filter((id) => !isWonder(id))
    .flatMap((id) => {
      const { piece } = MUSIC[id];
      const both = [...named(piece.parts), ...named(piece.wonder ?? {})];
      const { chordNotes, clashes } = checkHarmony(piece.chords, both, piece.beatsPerBar, 60 / piece.bpm);
      const problems = clashes.map((text) => ({ id, text }));
      if (chordNotes < MUSIC_RULES.chordNotes)
        problems.push({ id, text: `only ${(chordNotes * 100).toFixed(0)} % of the notes belong to the chords` });
      return problems;
    });
}

function* musicFaults(id: MusicId, made: Made): Generator<string> {
  const { sound } = made;
  const rules = MUSIC_RULES;
  const { piece } = MUSIC[id];
  if (made.seconds < rules.shortest || made.seconds > rules.longest)
    yield `lasts ${made.seconds.toFixed(1)} s, a loop has ${rules.shortest} to ${rules.longest} s`;
  if (sound.samples !== lengthOf(piece)) yield `has ${sound.samples} samples, the score has ${lengthOf(piece)}`;
  if (Math.abs(sound.loudness - MUSIC_LUFS) > rules.loudness)
    yield `has ${sound.loudness.toFixed(1)} LUFS instead of ${MUSIC_LUFS}`;
  if (sound.gap > rules.gap) yield `is silent for ${sound.gap.toFixed(2)} s`;
  if (sound.harshness > rules.harshness) yield `is sharp: ${sound.harshness.toFixed(1)} dB between 2 and 5 kHz`;
  if (sound.correlation < rules.correlation) yield `is too wide: correlation ${sound.correlation.toFixed(2)}`;
  if (sound.monoLoss > rules.monoLoss) yield `loses ${sound.monoLoss.toFixed(1)} dB on a single loudspeaker`;
  // the extra layer is never heard alone, see checkFolder
  if (!isWonder(id)) yield* balanceFaults(id, sound.octaves);
}

function* balanceFaults(id: MusicId, octaves: readonly BandLevel[]): Generator<string> {
  for (const { hertz, level } of balanceOf(octaves)) {
    const away = level - WARM_CURVE[hertz]!;
    if (Math.abs(away) <= MUSIC_RULES.corridor[hertz]! || (DARK.has(id) && away < 0 && hertz > 2000)) continue;
    yield `has ${away > 0 ? 'too much' : 'too little'} around ${hertz} Hz: ${away.toFixed(1)} dB off`;
  }
}

function* effectFaults(id: SoundId, made: Made): Generator<string> {
  const { sound } = made;
  const rules = EFFECT_RULES;
  const { level, loop } = EFFECTS[id];
  const heard = sound.loudest + made.gainDb;
  if (Math.abs(heard - level) > rules.level) yield `sounds at ${heard.toFixed(1)} LUFS instead of ${level.toFixed(1)}`;
  if (made.gainDb > 0) yield 'would have to be played louder than the player can';
  if (heard + sound.harshness > rules.sting)
    yield `stings: ${(heard + sound.harshness).toFixed(1)} LUFS between 2 and 5 kHz`;
  if (loop) return;
  if (made.seconds > rules.longest) yield `lasts ${made.seconds.toFixed(1)} s`;
  if (sound.quietStart > rules.quietStart) yield `is silent for the first ${sound.quietStart.toFixed(2)} s`;
  if (sound.gap > rules.gap) yield `has a hole of ${sound.gap.toFixed(2)} s`;
}

function* fileFaults(made: Made): Generator<string> {
  const { sound, timing } = made;
  if (sound.peak > 0) yield `is clipped: ${sound.peak.toFixed(1)} dBTP`;
  if (sound.offset > RULES.offset) yield `is not centred: ${sound.offset.toFixed(0)} dBFS`;
  if (made.codingNoise > RULES.codingNoise) yield `is damaged by the encoder: ${made.codingNoise.toFixed(1)} dB`;
  if (made.clicks.length && !CRACKLING.has(made.id))
    yield `clicks at ${made.clicks.slice(0, 4).map((at) => `${at.toFixed(3)} s`)}`;
  if (made.seam > RULES.seam) yield `has a seam that can be heard: ${made.seam.toFixed(0)} times the usual edge`;
  if (!made.repeats) yield 'does not flow into its own beginning after encoding';
  // see encode.ts: what Android and players without exact trimming need
  const end = timing.editStart + timing.editLength;
  if (timing.movieScale !== SAMPLE_RATE || timing.mediaScale !== SAMPLE_RATE) yield 'has a rough time scale';
  if (timing.editLength !== Math.round(made.seconds * SAMPLE_RATE)) yield 'has an edit list of the wrong length';
  if (timing.editStart >= 4 * FRAME || timing.mediaLength - end >= 3 * FRAME) yield 'cannot be trimmed by Android';
  if (made.loop && end % FRAME !== 0) yield 'does not end together with a frame';
}

export const checkSound = (made: Made): Problem[] =>
  [...fileFaults(made), ...(isMusic(made.id) ? musicFaults(made.id, made) : effectFaults(made.id, made))].map(
    (text) => ({ id: variationsOf(made.id) > 1 ? `${made.id} ${made.variation + 1}` : made.id, text }),
  );

/** Rules about several files at once. */
export function checkFolder(all: readonly Made[], index: readonly AudioEntry[]): Problem[] {
  const problems: Problem[] = [];
  const find = (id: AudioId): Made | undefined => all.find((made) => made.id === id);
  for (const id of [...MUSIC_IDS, ...SOUND_IDS]) {
    const entry = index.find((e) => e.id === id);
    if (!entry) problems.push({ id, text: 'is missing in the index' });
    else if (entry.variations.length !== variationsOf(id)) problems.push({ id, text: 'has lost variations' });
  }
  const files = index.flatMap((entry) => entry.variations);
  const made = new Set(all.map(({ id, variation }) => fileName(id, variation)));
  for (const file of files)
    if (!made.has(file)) problems.push({ id: file, text: 'is in the index but not on the disk' });
  if (new Set(files).size !== files.length) problems.push({ id: 'index', text: 'two sounds share a file name' });

  for (const globe of GLOBE_MUSIC_IDS) {
    const theme = find(globe);
    const wonder = find(wonderOf(globe));
    if (!theme || !wonder) continue;
    if (theme.sound.samples !== wonder.sound.samples)
      problems.push({ id: globe, text: 'the two layers have different lengths and will drift apart' });
    // the peaks of both layers practically never meet, so this is a careful estimate
    const highest = gain(theme.sound.peak + theme.gainDb) + gain(wonder.sound.peak + wonder.gainDb);
    if (highest > 1) problems.push({ id: globe, text: 'both layers together can be clipped' });
    const both = together(theme.sound.octaves, wonder.sound.octaves, wonder.gainDb - theme.gainDb);
    for (const text of balanceFaults(globe, both)) problems.push({ id: globe, text: `with its extra layer ${text}` });
  }

  const bytes = all.reduce((sum, { bytes: size }) => sum + size, 0);
  if (bytes >= MOST_BYTES)
    problems.push({
      id: 'folder',
      text: `has ${(bytes / 1e6).toFixed(1)} MB, at most ${MOST_BYTES / 1e6} are allowed`,
    });
  return problems;
}

export const analyse = (all: readonly Made[], index: readonly AudioEntry[]): Problem[] => [
  ...checkNotes(),
  ...all.flatMap(checkSound),
  ...checkFolder(all, index),
];
