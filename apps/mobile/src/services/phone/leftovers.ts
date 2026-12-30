/**
 * The 3D engine never reads a model where it lies. It copies it first, also one that is on the phone already, and forgets the copy
 * (`VROGLTFLoader::loadGLTFFromResource`). A family that walks a lot would lose gigabytes that way, and the streets around a home would stay on the
 * phone when the globe has long gone from there. And a photo of the own room begins as a file of the engine: when the app dies in that moment, nobody
 * else would ever take it away.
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

/** The engine calls a photo of the own room like this, and `stage/picture.native.ts` takes it away a moment later. */
export const ROOM_PICTURE = 'stage-room';
/**
 * Where that file lies, looked up in the engine 3.6.0. Android (`MediaCapture.getAppMediaDir`): in the folder for pictures that the phone gives to
 * every app, outside of our own ones, and Expo has no name for it. iPhones (`VROViewRecorder checkAndGetTempFileURL`): in one of its own.
 */
function placesOfPictures(): Directory[] {
  if (Platform.OS === 'ios') return [new Directory(copies(), 'viro_media')];
  const [, user = '0', app] = /\/data\/(?:user\/(\d+)|data)\/([^/]+)/.exec(Paths.document.uri) ?? [];
  const pictures = new Directory(`file:///storage/emulated/${user}/Android/data/${app}/files/Pictures`);
  return [...(app ? [pictures] : []), Paths.document];
}

/** A clock that was wrong once must not keep them for years. */
const isOld = (file: File): boolean => Math.abs(Date.now() - (file.lastModified ?? 0)) > SPARE_MS;
function clear(folder: () => Directory, goes: (file: File) => boolean): void {
  try {
    for (const file of folder().list()) if (file instanceof File && goes(file)) file.delete();
  } catch {
    // the next time
  }
}

/** Nobody has made a photo since then: what was there before belongs to an app that has died. */
let began = 0;
function sweep(): void {
  clear(copies, (file) => COPY.test(file.name) && isOld(file));
  for (const place of placesOfPictures())
    clear(
      () => place,
      (file) => file.name.startsWith(`${ROOM_PICTURE}.`) && (isOld(file) || (file.lastModified ?? 0) < began),
    );
}

/** Sweeps now, for what a crash has left, then every few minutes, whenever the app leaves the front, and at once when the phone is full. */
export function keepSwept(): void {
  began = Date.now();
  setTimeout(sweep, START_MS);
  setInterval(sweep, EVERY_MS);
  noRoom.add(sweep);
  AppState.addEventListener('change', (state) => {
    // everybody else who hears of it has begun to save by then
    if (state === 'background') void Promise.resolve().then(sweep);
  });
}
