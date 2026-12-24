/**
 * Turns samples into an .m4a file (AAC) that plays exactly these samples again.
 *
 * Loops are seamless by construction. An encoder remembers what it has just heard, so it gets the end of the loop as a
 * run-up and arrives at the beginning in the same state as after the last frame. The run-up is cut away again. Because
 * a loop has whole frames, what follows it in the file is then its own beginning, bit for bit.
 */
import { randomUUID } from 'node:crypto';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Mono } from '../dsp/basics.ts';
import { FRAME, SAMPLE_RATE } from '../dsp/basics.ts';
import { ffmpeg } from './ffmpeg.ts';
import { readTiming, setEdit } from './mp4.ts';

/** Everything in frames. The encoder forgets within one or two seconds and looks ahead a little; this is plenty. */
const RUN_UP = 256;
const LOOK_AHEAD = 3;
/** The first frame of every encoder is not music yet. */
const LATE = 1;
/** What stays around a loop: decoders need a frame to get going, Android accepts less than four in front of it. */
const BEFORE = 2;
const AFTER = 1;

export interface Encoding {
  loop: boolean;
  /** Constant quality: about 0.45 = 55, 0.6 = 70, 1 = 100 kbit/s for stereo music. */
  quality: number;
}

const interleave = (channels: readonly Mono[], from: number, to: number): Buffer => {
  const length = channels[0]!.length;
  const out = new Float32Array((to - from) * channels.length);
  channels.forEach((channel, c) => {
    for (let i = from; i < to; i++) out[(i - from) * channels.length + c] = channel[((i % length) + length) % length]!;
  });
  return Buffer.from(out.buffer);
};

/** Cuts a stream of AAC into its frames. Each of them says in its header how long it is. */
function framesOf(stream: Buffer): Buffer[] {
  const out: Buffer[] = [];
  for (let at = 0; at < stream.length; ) {
    if (stream[at] !== 0xff || (stream[at + 1]! & 0xf0) !== 0xf0) throw new Error('ffmpeg did not write AAC frames');
    const size = ((stream[at + 3]! & 3) << 11) | (stream[at + 4]! << 3) | (stream[at + 5]! >> 5);
    out.push(stream.subarray(at, at + size));
    at += size;
  }
  return out;
}

const compress = (pcm: Buffer, channels: number, quality: number): Promise<Buffer> =>
  ffmpeg(
    [
      ...['-f', 'f32le', '-ar', String(SAMPLE_RATE), '-ac', String(channels), '-i', 'pipe:0'],
      // measured against the masking threshold, the fast coder at 70 kbit/s is as good as the default one at 100
      ...['-c:a', 'aac', '-aac_coder', 'fast', '-q:a', String(quality)],
      // replacing noise by other noise and sharing one channel save hardly any bytes, but they can be heard
      ...['-aac_pns', '0', '-aac_is', '0', '-aac_tns', '0'],
      ...['-flags:a', '+bitexact', '-f', 'adts', 'pipe:1'],
    ],
    pcm,
  );

/** Puts frames into an MP4 file without touching them. */
async function pack(frames: readonly Buffer[]): Promise<Buffer> {
  const path = join(tmpdir(), `sound-${randomUUID()}.m4a`);
  const options = [
    ...['-f', 'aac', '-i', 'pipe:0', '-c', 'copy'],
    // the time scale of the edit list has to be the sample rate, or loops are cut to milliseconds
    ...['-movie_timescale', String(SAMPLE_RATE), '-movflags', '+faststart'],
    // no dates and no program names: the same samples always give the same file
    ...['-map_metadata', '-1', '-fflags', '+bitexact', '-f', 'ipod', path],
  ];
  try {
    await ffmpeg(options, Buffer.concat(frames));
    return await readFile(path);
  } finally {
    await rm(path, { force: true });
  }
}

export async function encode(channels: readonly Mono[], { loop, quality }: Encoding): Promise<Buffer> {
  const length = channels[0]!.length;
  if (loop && length % FRAME) throw new Error(`A loop of ${length} samples has no whole frames, use loopSeconds`);
  const pcm = loop
    ? interleave(channels, -RUN_UP * FRAME, length + LOOK_AHEAD * FRAME)
    : interleave(channels, 0, length);
  const all = framesOf(await compress(pcm, channels.length, quality));
  const start = RUN_UP + LATE;
  const frames = loop ? all.slice(start - BEFORE, start + length / FRAME + AFTER) : all;
  const file = await pack(frames);
  const timing = readTiming(file);
  if (timing.frames !== frames.length || timing.movieScale !== SAMPLE_RATE || timing.mediaScale !== SAMPLE_RATE)
    throw new Error('ffmpeg wrote an MP4 file with other frames or another time scale');
  setEdit(file, (loop ? BEFORE : LATE) * FRAME, length);
  return file;
}

/** Decodes a file, by default with everything that its edit list tells players to leave out. */
export async function decode(file: Buffer, channels: number, everything = true): Promise<Mono[]> {
  const path = join(tmpdir(), `sound-${randomUUID()}.m4a`);
  const options = everything ? ['-ignore_editlist', '1', '-flags2', '+skip_manual'] : [];
  try {
    await writeFile(path, file);
    const bytes = await ffmpeg([...options, '-i', path, '-f', 'f32le', '-ac', String(channels), 'pipe:1']);
    const all = new Float32Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 4));
    const length = Math.floor(all.length / channels);
    return Array.from({ length: channels }, (_, c) => Float32Array.from({ length }, (__, i) => all[i * channels + c]!));
  } finally {
    await rm(path, { force: true });
  }
}
