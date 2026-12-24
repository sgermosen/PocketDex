/** What a finished composition consists of. */
import type { Room } from '../dsp/space.ts';
import type { Instrument } from '../instruments/instrument.ts';
import type { ChordSpan } from '../score/chords.ts';
import type { Note } from '../score/notes.ts';

export interface Part {
  play: Instrument;
  notes: Note[];
  /** Loudness next to the leading voice, in LU: 0 = as loud, -6 = clearly behind. */
  level: number;
  /** True for melodies: they breathe with the phrase. */
  sings?: boolean;
  /** -1 left, 1 right. Added to where the instrument already sits. */
  pan?: number;
  /** 0 = mono, 1 = as played, 1.4 = wider. */
  width?: number;
  /** Hertz. Keeps the parts out of each other's way. */
  lowCut?: number;
  highCut?: number;
  /** How much of it goes into the room, 0 to 1. */
  room?: number;
  /** How much of it goes into the tape echo, 0 to 1. */
  echo?: number;
  chorus?: number;
  /** Typical timing fault in seconds. */
  loose?: number;
}

export interface Piece {
  title: string;
  /** Major or relative minor of F, C, G or D: the effects of the game fit over all of them. */
  key: string;
  bpm: number;
  beatsPerBar: number;
  bars: number;
  chords: ChordSpan[];
  /** Beats of one phrase, usually four bars. */
  phrase: number;
  swing?: number;
  rubato?: number;
  room: Room;
  /** Echo time in beats and how much comes back. */
  echo?: { beats: number; feedback: number };
  parts: Record<string, Part>;
  /** The extra layer for encounters. */
  wonder?: Record<string, Part>;
  /** 0 to 1: tape saturation. */
  warmth?: number;
  /** Cents of slow and quick wobble, like an old cassette. */
  wobble?: readonly [slow: number, quick: number];
  /** Decibels at the bright end, negative = darker. */
  shine?: number;
}
