/**
 * Just enough MP4 to say exactly which samples of a file are the sound. An AAC encoder adds a little silence before
 * and after every recording; the edit list tells players what to leave out, and without it a loop stutters.
 */

interface Box {
  type: string;
  /** Offset of the content behind the header. */
  start: number;
  end: number;
}

const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts']);

function* boxes(file: Buffer, from = 0, to = file.length): Generator<Box> {
  for (let at = from; at + 8 <= to; ) {
    const size = file.readUInt32BE(at);
    const type = file.toString('latin1', at + 4, at + 8);
    const long = size === 1;
    const length = long ? Number(file.readBigUInt64BE(at + 8)) : size === 0 ? to - at : size;
    if (length < 8 || at + length > to) throw new Error(`Broken MP4 box "${type}"`);
    const box = { type, start: at + (long ? 16 : 8), end: at + length };
    yield box;
    if (CONTAINERS.has(type)) yield* boxes(file, box.start, box.end);
    at += length;
  }
}

function find(file: Buffer, type: string): Box {
  for (const box of boxes(file)) if (box.type === type) return box;
  throw new Error(`The MP4 file has no "${type}" box`);
}

export interface AudioTiming {
  /** Units per second of the edit list and of the media. Both have to be the sample rate. */
  movieScale: number;
  mediaScale: number;
  /** Samples of all encoded frames together. */
  mediaLength: number;
  frames: number;
  /** The first sample that is played, and how many follow. */
  editStart: number;
  editLength: number;
}

export function readTiming(file: Buffer): AudioTiming {
  const movie = find(file, 'mvhd').start;
  const media = find(file, 'mdhd').start;
  const edit = find(file, 'elst').start;
  if (file[movie] !== 0 || file[media] !== 0 || file[edit] !== 0)
    throw new Error('Only short MP4 headers are supported');
  if (file.readUInt32BE(edit + 4) !== 1) throw new Error('A sound needs exactly one edit');
  const times = find(file, 'stts').start;
  let frames = 0;
  for (let i = 0; i < file.readUInt32BE(times + 4); i++) frames += file.readUInt32BE(times + 8 + i * 8);
  return {
    movieScale: file.readUInt32BE(movie + 12),
    mediaScale: file.readUInt32BE(media + 12),
    mediaLength: file.readUInt32BE(media + 16),
    frames,
    editLength: file.readUInt32BE(edit + 8),
    editStart: file.readInt32BE(edit + 12),
  };
}

/** Plays `length` samples from sample `start` of the encoded material, and nothing else. */
export function setEdit(file: Buffer, start: number, length: number): void {
  const edit = find(file, 'elst').start;
  file.writeUInt32BE(length, edit + 8);
  file.writeInt32BE(start, edit + 12);
  file.writeUInt32BE(length, find(file, 'mvhd').start + 16);
  file.writeUInt32BE(length, find(file, 'tkhd').start + 20);
}
