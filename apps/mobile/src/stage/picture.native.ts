/** Phone version: copies the view that holds the stage, or the camera of the real room. There is never more than one picture on the phone. */
import { ImageFormat, makeImageFromView } from '@shopify/react-native-skia';
import type { RefObject } from 'react';
import { services } from '../services/index.ts';
import { pickUp } from '../services/phone/files.ts';
import { ROOM_PICTURE } from '../services/phone/leftovers.ts';
import { director } from './director.ts';

export interface PictureRefs {
  view: RefObject<unknown>;
  navigator: RefObject<unknown>;
}
let refs: PictureRefs | null = null;
/** One name for all: the next picture deletes the one before. */
const NAME = 'stage-picture.jpg';
export const setPictureRefs = (next: PictureRefs | null): void => {
  refs = next;
};

export const forgetPicture = (): Promise<void> => services.assets.discard(NAME);

interface Camera {
  sceneNavigator: {
    takeScreenshot(name: string, save: boolean): Promise<{ success: boolean; url?: string }>;
  };
}
const keep = async (bytes: Uint8Array): Promise<string | null> => {
  const source = await services.assets.temporary(NAME, bytes);
  return typeof source === 'number' ? null : source.uri;
};

/** The camera may close in the middle of it, and then nobody ever answers. */
const ANSWERS_MS = 5_000;

/** What the camera sees lies in a surface of its own, and a copy of the view would be black there. Only the engine can read it. */
async function pictureOfTheRoom(): Promise<string | null> {
  const camera = refs?.navigator.current as Camera | null | undefined;
  if (!camera) return null;
  // never true: that would put it into the gallery of the phone at once, without the grown-up
  const answer = camera.sceneNavigator
    .takeScreenshot(ROOM_PICTURE, false)
    .then(({ success, url }) => (success && url ? pickUp(url) : null));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<null>((done) => {
    timer = setTimeout(done, ANSWERS_MS, null);
  });
  try {
    // an answer that comes later is still picked up, so its file is gone, and nobody looks at it
    const bytes = await Promise.race([answer, tooLate]);
    return bytes && (await keep(bytes));
  } finally {
    clearTimeout(timer);
    answer.catch(() => undefined);
  }
}

export async function takePicture(): Promise<string | null> {
  if (!refs?.view.current) return null;
  if (director.store.getState().engine === 'room') return pictureOfTheRoom();
  const image = await makeImageFromView(refs.view as Parameters<typeof makeImageFromView>[0]);
  if (!image) return null;
  try {
    return await keep(image.encodeToBytes(ImageFormat.JPEG, 92));
  } finally {
    image.dispose();
  }
}
