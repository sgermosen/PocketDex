/** One sound from the recipe to the file, together with everything that the checks want to know about it. */
import type { AudioId } from '../ids.ts';
import { decode, encode } from './encode.ts';
import type { Measurement } from './measure.ts';
import { clicksIn, codingNoise, measure, seamOf } from './measure.ts';
import type { AudioTiming } from './mp4.ts';
import { readTiming } from './mp4.ts';
import { render, secondsOf } from './render.ts';

export interface Task {
  id: AudioId;
  variation: number;
}

export interface Made extends Task {
  seconds: number;
  loop: boolean;
  gainDb: number;
  bpm?: number;
  beatsPerBar?: number;
  bytes: number;
  timing: AudioTiming;
  /** Measured on the decoded file, so on what a phone plays. */
  sound: Measurement;
  /** Found before encoding, because an encoder smears a click into something that only ears find. In seconds. */
  clicks: number[];
  /** Loops only: how much the seam stands out, see `seamOf`. */
  seam: number;
  /** What the encoder added, in decibels below the sound. */
  codingNoise: number;
}

export async function make({ id, variation }: Task): Promise<{ file: Buffer; made: Made }> {
  const rendering = render(id, variation);
  const { channels, loop, quality, gainDb, bpm, beatsPerBar } = rendering;
  const file = await encode(channels, { loop, quality });
  const played = await decode(file, channels.length);
  return {
    file,
    made: {
      id,
      variation,
      seconds: secondsOf(rendering),
      loop,
      gainDb,
      ...(bpm === undefined ? {} : { bpm }),
      ...(beatsPerBar === undefined ? {} : { beatsPerBar }),
      bytes: file.length,
      timing: readTiming(file),
      sound: measure(played),
      clicks: channels.flatMap((channel) => clicksIn(channel, loop)),
      seam: loop ? Math.max(seamOf(channels), seamOf(played)) : 0,
      codingNoise: codingNoise(channels, played),
    },
  };
}
