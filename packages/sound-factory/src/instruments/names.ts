/** What other music programs call our instruments. */
import * as groups from './groups.ts';
import type { Instrument } from './instrument.ts';
import * as keys from './keys.ts';
import * as percussion from './percussion.ts';
import * as plucked from './plucked.ts';
import * as struck from './struck.ts';
import * as winds from './winds.ts';

/** Programs of General MIDI, counted from 0. */
const PROGRAMS = new Map<Instrument, number>([
  [keys.feltPiano, 0],
  [keys.electricPiano, 4],
  [struck.celesta, 8],
  [struck.glockenspiel, 9],
  [struck.musicBox, 10],
  [struck.vibraphone, 11],
  [struck.marimba, 12],
  [struck.handbell, 14],
  [struck.timpani, 47],
  [struck.glass, 98],
  [struck.kalimba, 108],
  [plucked.guitar, 24],
  [plucked.ukulele, 24],
  [plucked.mandolin, 25],
  [plucked.uprightBass, 32],
  [plucked.pizzicato, 45],
  [plucked.harp, 46],
  [winds.pipes, 19],
  [winds.concertina, 21],
  [winds.clarinet, 71],
  [winds.flute, 73],
  [winds.recorder, 74],
  [winds.whistling, 78],
  [winds.ocarina, 79],
  [groups.strings, 48],
  [groups.softViolins, 48],
  [groups.choirAh, 52],
  [groups.choirOo, 53],
  [groups.humming, 53],
  [groups.singingGlasses, 92],
]);

/** Keys of the General MIDI drum kit. The surface of the record is no instrument and gets none. */
const DRUMS = new Map<Instrument, number | null>([
  [percussion.softKick, 36],
  [percussion.brushTap, 38],
  [percussion.brushSweep, 40],
  [percussion.claps, 39],
  [percussion.fingerSnap, 37],
  [percussion.tambourine, 54],
  [percussion.handDrum, 63],
  [percussion.shaker, 70],
  [percussion.spoons, 75],
  [percussion.clockwork, 77],
  [percussion.woodBlock, 76],
  [percussion.triangle, 81],
  [percussion.sleighBells, 82],
  [struck.crockery, 80],
  [percussion.vinyl, null],
]);

export const hasPitch = (instrument: Instrument): boolean => !DRUMS.has(instrument);

export type MidiSound = { program: number } | { drum: number } | null;

/** Null: nothing that belongs into a score. */
export function midiSoundOf(instrument: Instrument): MidiSound {
  const drum = DRUMS.get(instrument);
  if (drum !== undefined) return drum === null ? null : { drum };
  const program = PROGRAMS.get(instrument);
  if (program === undefined) throw new Error('This instrument has no MIDI name yet, see src/instruments/names.ts');
  return { program };
}
