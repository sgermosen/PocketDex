/** One sound from the recipe to its files, together with everything that the checks want to know about them. */
import type { Mono } from '../dsp/basics.ts';
import { SAMPLE_RATE } from '../dsp/basics.ts';
import type { AudioId } from '../ids.ts';
import { decode, encode } from './encode.ts';
import type { Measurement } from './measure.ts';
import { clicksIn, codingNoise, measure, repeats, seamOf } from './measure.ts';
import type { AudioTiming } from './mp4.ts';
import { readTiming } from './mp4.ts';
import type { Rendering } from './render.ts';
import { render } from './render.ts';

export interface Made {
  id: AudioId;
  /** Counted from 0. */
  variation: number;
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
  /** Loops only, also before encoding: how much the seam stands out, see `seamOf`. */
  seam: number;
  /** Loops only: what follows the loop in the file is its own beginning, bit for bit. */
  repeats: boolean;
  /** What the encoder added, in decibels below the sound. */
  codingNoise: number;
}

export interface Finished {
  made: Made;
  file: Buffer;
}

async function finish(id: AudioId, variation: number, channels: readonly Mono[], how: Rendering): Promise<Finished> {
  const { loop, quality, gainDb, bpm, beatsPerBar } = how;
  const file = await encode(channels, { loop, quality });
  const timing = readTiming(file);
  const all = await decode(file, channels.length);
  const played = all.map((channel) => channel.slice(timing.editStart, timing.editStart + timing.editLength));
  return {
    file,
    made: {
      id,
      variation,
      seconds: channels[0]!.length / SAMPLE_RATE,
      loop,
      gainDb,
      ...(bpm === undefined ? {} : { bpm }),
      ...(beatsPerBar === undefined ? {} : { beatsPerBar }),
      bytes: file.length,
      timing,
      sound: measure(played),
      clicks: channels.flatMap((channel) => clicksIn(channel, loop)),
      seam: loop ? seamOf(channels) : 0,
      repeats: !loop || all.every((channel) => repeats(channel, timing)),
      codingNoise: codingNoise(channels, played),
    },
  };
}

/** All variations of a sound. They are made together because they share one volume. */
export async function make(id: AudioId): Promise<Finished[]> {
  const rendering = render(id);
  const out: Finished[] = [];
  for (const [variation, channels] of rendering.sounds.entries())
    out.push(await finish(id, variation, channels, rendering));
  return out;
}
