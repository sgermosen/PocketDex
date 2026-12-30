/**
 * Puts the models of the app on the disk of an Android phone before the 3D engine asks for them.
 *
 * The engine copies a model that is part of the app into one file with a fixed name, each time, while other threads may still read that file. With
 * two equal things in one moment a reader gets half a model, goes on behind its end, and the whole app is gone. Of an address that begins with
 * file:// it makes a copy of its own every time. See tasks/T-140.
 */
import type { AssetSource } from '../../contracts/services.ts';

export interface Unpacker {
  /** What the engine may load right now. null: the file has to be copied first. */
  now(source: AssetSource): AssetSource | null;
  /** Whoever asks in the same moment waits for the same copy. */
  unpack(source: AssetSource): Promise<AssetSource>;
  /** The engine could not read it. true: it was a copy, which may have been swept away, so the next one can be better. */
  forget(source: AssetSource): boolean;
}

export function createUnpacker(copyOut: ((module: number) => Promise<string>) | null): Unpacker {
  const ready = new Map<number, AssetSource>();
  const onTheWay = new Map<number, Promise<AssetSource>>();
  const packed = (source: AssetSource): source is number => copyOut !== null && typeof source === 'number';

  return {
    now: (source) => (packed(source) ? (ready.get(source) ?? null) : source),
    unpack(source) {
      if (!copyOut || !packed(source)) return Promise.resolve(source);
      const there = ready.get(source);
      if (there) return Promise.resolve(there);
      let copy = onTheWay.get(source);
      if (!copy) {
        copy = copyOut(source)
          .then((uri) => {
            const file = { uri };
            ready.set(source, file);
            return file;
          })
          .finally(() => onTheWay.delete(source));
        onTheWay.set(source, copy);
      }
      return copy;
    },
    forget: (source) => packed(source) && ready.delete(source),
  };
}
