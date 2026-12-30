/** Reads what a finished app is made of, from the bytes alone: the package, its Java code and its libraries. */
import { inflateRawSync } from 'node:zlib';

/**
 * Every file of a package (.apk is a zip), by the table at its end: name → { place, read() }. place says where its bytes begin when they lie in the
 * package as they are, null when they are packed.
 */
export function filesIn(archive) {
  const END_OF_TABLE = 0x06054b50;
  let end = archive.length - 22;
  while (end >= 0 && archive.readUInt32LE(end) !== END_OF_TABLE) end--;
  if (end < 0) throw new Error('This is no package: it has no table of its files');
  const files = new Map();
  let at = archive.readUInt32LE(end + 16);
  for (let left = archive.readUInt16LE(end + 10); left > 0; left--) {
    const packed = archive.readUInt16LE(at + 10) !== 0;
    const size = archive.readUInt32LE(at + 20);
    const lengths = [28, 30, 32].map((offset) => archive.readUInt16LE(at + offset));
    // in front of the bytes stand the name once more and a gap, which moves them to a place that the phone likes
    const head = archive.readUInt32LE(at + 42);
    const start = head + 30 + archive.readUInt16LE(head + 26) + archive.readUInt16LE(head + 28);
    files.set(archive.toString('utf8', at + 46, at + 46 + lengths[0]), {
      place: packed ? null : start,
      read() {
        const bytes = archive.subarray(start, start + size);
        return packed ? inflateRawSync(bytes) : bytes;
      },
    });
    at += 46 + lengths[0] + lengths[1] + lengths[2];
  }
  return files;
}

/**
 * Names of the classes that a piece of Android code (classes.dex) really contains, as "Lcom/example/Thing;". What it only mentions does not count:
 * the camera mentions Google's scanner, although it was built without it.
 */
export function classesIn(dex) {
  const at = (offset) => dex.readUInt32LE(offset);
  const [strings, types, count, classes] = [0x3c, 0x44, 0x60, 0x64].map(at);
  return Array.from({ length: count }, (_, i) => {
    const type = at(classes + i * 32);
    let start = at(strings + at(types + type * 4) * 4);
    // in front of the text stands its length, in as many bytes as it needs
    while (dex[start] & 0x80) start++;
    return dex.toString('latin1', start + 1, dex.indexOf(0, start + 1));
  });
}

/** The same names out of the list of R8, which gives most classes a short one: "com.example.Thing -> a.b:" */
export const classesBefore = (mapping) =>
  [...mapping.matchAll(/^(\S+) -> \S+:$/gm)].map(([, name]) => `L${name.replaceAll('.', '/')};`);

/**
 * The largest memory page with which a phone can still load this library: the smallest alignment of the parts that it puts into its memory.
 * 0 = this is no library for a processor of 64 bit.
 */
export function pageSizeOf(library) {
  const [MARK, FOR_64_BIT, LOADED] = [0x7f454c46, 2, 1];
  if (library.length < 64 || library.readUInt32BE(0) !== MARK || library[4] !== FOR_64_BIT) return 0;
  const first = Number(library.readBigUInt64LE(32));
  const [size, count] = [library.readUInt16LE(54), library.readUInt16LE(56)];
  const pages = [];
  for (let at = first; at < first + size * count; at += size)
    if (library.readUInt32LE(at) === LOADED) pages.push(Number(library.readBigUInt64LE(at + 48)));
  return pages.length ? Math.min(...pages) : 0;
}
