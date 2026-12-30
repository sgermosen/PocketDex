/**
 * The 3D engine never reads a model where it lies. It copies it first, also one that is on the phone already, and forgets the copy
 * (`VROGLTFLoader::loadGLTFFromResource`). A family that walks a lot would lose gigabytes that way, and the streets around a home would stay on the
 * phone when the globe has long gone from there.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { AppState, Platform } from 'react-native';
import { noRoom } from '../shared/room-left.ts';

/** Android: `Viro123tmp`. iPhones: a number that the system makes up, and then the name of our file. */
const COPY = Platform.OS === 'ios' ? /^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}-[0-9A-F-]+_/ : /^Viro\d+tmp$/;
/** Whatever is younger may still be read, by a slow phone that loads a whole globe at once. */
const SPARE_MS = 60_000;
/** Somebody who walks with the screen on makes about 20 MB in this time. */
const EVERY_MS = 10 * 60_000;
/** The first screen comes first. */
const START_MS = 10_000;

/** iPhones have a folder of their own for temporary files. Expo has no name for it, but it lies beside the cache. */
const copies = (): Directory =>
  Platform.OS === 'ios' ? new Directory(Paths.cache.parentDirectory.parentDirectory, 'tmp') : Paths.cache;

function sweep(): void {
  try {
    for (const file of copies().list()) {
      if (!(file instanceof File) || !COPY.test(file.name)) continue;
      // a clock that was wrong once must not keep them for years
      if (Math.abs(Date.now() - (file.lastModified ?? 0)) > SPARE_MS) file.delete();
    }
  } catch {
    // the next time
  }
}

/** Sweeps now, for what a crash has left, then every few minutes, whenever the app leaves the front, and at once when the phone is full. */
export function keepSwept(): void {
  setTimeout(sweep, START_MS);
  setInterval(sweep, EVERY_MS);
  noRoom.add(sweep);
  AppState.addEventListener('change', (state) => {
    // everybody else who hears of it has begun to save by then
    if (state === 'background') void Promise.resolve().then(sweep);
  });
}
