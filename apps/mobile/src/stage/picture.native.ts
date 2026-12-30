/** Phone version: copies the view that holds the stage, or the camera of the real room. There is never more than one picture on the phone. */
import { ImageFormat, makeImageFromView } from '@shopify/react-native-skia';
import type { RefObject } from 'react';
import { services } from '../services/index.ts';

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

export async function takePicture(): Promise<string | null> {
  if (!refs?.view.current) return null;
  const image = await makeImageFromView(refs.view as Parameters<typeof makeImageFromView>[0]);
  if (!image) return null;
  try {
    const source = await services.assets.temporary(NAME, image.encodeToBytes(ImageFormat.JPEG, 92));
    return typeof source === 'number' ? null : source.uri;
  } finally {
    image.dispose();
  }
}
