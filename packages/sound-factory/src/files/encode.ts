/** Turns samples into an .m4a file (AAC) that plays exactly these samples again, loops included. */
import { randomUUID } from 'node:crypto';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Mono } from '../dsp/basics.ts';
import { SAMPLE_RATE } from '../dsp/basics.ts';
import { ffmpeg } from './ffmpeg.ts';
import { readTiming, setEdit } from './mp4.ts';

/** Samples per AAC frame. Every encoder starts with one frame that is not music yet. */
export const FRAME = 1024;

/**
 * A loop is encoded with its own end in front of it and its own beginning behind it. Every frame of the loop then has
 * the neighbours that it has while playing round and round, and the seam is as clean as any other place.
 *
 * Android accepts less than four frames in front of the sound. Within that limit the lead-in is chosen so that the loop
 * ends together with a frame: players that can only leave out whole frames are gapless, too.
 */
const leadIn = (length: number): number => 2 * FRAME + ((FRAME - (length % FRAME)) % FRAME);
const LEAD_OUT = FRAME;

export interface Encoding {
  loop: boolean;
  /** Constant quality: about 0.5 = 55, 0.65 = 75, 1 = 100 kbit/s for stereo music. */
  quality: number;
}

const interleave = (channels: readonly Mono[], from: number, to: number): Float32Array => {
  const length = channels[0]!.length;
  const out = new Float32Array((to - from) * channels.length);
  channels.forEach((channel, c) => {
    for (let i = from; i < to; i++) out[(i - from) * channels.length + c] = channel[((i % length) + length) % length]!;
  });
  return out;
};

const pcmInput = (channels: number): string[] => [
  '-f',
  'f32le',
  '-ar',
  String(SAMPLE_RATE),
  '-ac',
  String(channels),
  '-i',
  'pipe:0',
];

export async function encode(channels: readonly Mono[], { loop, quality }: Encoding): Promise<Buffer> {
  const length = channels[0]!.length;
  const before = loop ? leadIn(length) : 0;
  const pcm = interleave(channels, -before, loop ? length + LEAD_OUT : length);
  const path = join(tmpdir(), `sound-${randomUUID()}.m4a`);
  try {
    await ffmpeg(
      [
        ...pcmInput(channels.length),
        // measured against the masking threshold, the fast coder at 75 kbit/s is better than the default one at 96
        ...['-c:a', 'aac', '-aac_coder', 'fast', '-q:a', String(quality)],
        // the time scale of the edit list has to be the sample rate, or loops are cut to milliseconds
        ...['-movie_timescale', String(SAMPLE_RATE), '-movflags', '+faststart'],
        // no dates and no encoder names: the same samples always give the same file
        ...['-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-f', 'ipod', path],
      ],
      Buffer.from(pcm.buffer),
    );
    const file = await readFile(path);
    setEdit(file, FRAME + before, length);
    const timing = readTiming(file);
    if (timing.movieScale !== SAMPLE_RATE || timing.mediaScale !== SAMPLE_RATE)
      throw new Error('ffmpeg wrote a time scale that is not the sample rate');
    return file;
  } finally {
    await rm(path, { force: true });
  }
}

/** Plays a file: exactly the samples that its edit list promises, or everything that was encoded. */
export async function decode(file: Buffer, channels: number, raw = false): Promise<Mono[]> {
  const path = join(tmpdir(), `sound-${randomUUID()}.m4a`);
  try {
    await writeFile(path, file);
    const ignore = raw ? ['-ignore_editlist', '1', '-flags2', '+skip_manual'] : [];
    const bytes = await ffmpeg([...ignore, '-i', path, '-f', 'f32le', '-ac', String(channels), 'pipe:1']);
    const all = new Float32Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 4));
    return Array.from({ length: channels }, (_, c) => {
      const length = Math.floor(all.length / channels);
      const out = new Float32Array(raw ? length : Math.min(length, readTiming(file).editLength));
      for (let i = 0; i < out.length; i++) out[i] = all[i * channels + c]!;
      return out;
    });
  } finally {
    await rm(path, { force: true });
  }
}
