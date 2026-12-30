/** Phone version: copies the view that holds the stage, or the camera of the real room. There is never more than one picture on the phone. */
import { ImageFormat, makeImageFromView } from '@shopify/react-native-skia';
import type { RefObject } from 'react';
import { services } from '../services/index.ts';
import { pickUp } from '../services/phone/files.ts';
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

/** What the camera sees lies in a surface of its own, and a copy of the view would be black there. Only the engine can read it. */
async function pictureOfTheRoom(): Promise<string | null> {
  const camera = refs?.navigator.current as Camera | null | undefined;
  if (!camera) return null;
  // never true: that would put it into the gallery of the phone at once, without the grown-up
  const { success, url } = await camera.sceneNavigator.takeScreenshot('stage-room', false);
  return success && url ? keep(await pickUp(url)) : null;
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
