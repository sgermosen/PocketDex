/** Phone version: copies the view that holds the stage. The file stays in the cache of the app until a grown-up saves it. */
import { ImageFormat, makeImageFromView } from '@shopify/react-native-skia';
import type { RefObject } from 'react';
import { services } from '../services/index.ts';

export interface PictureRefs {
  view: RefObject<unknown>;
  navigator: RefObject<unknown>;
}
let refs: PictureRefs | null = null;
let count = 0;
export const setPictureRefs = (next: PictureRefs | null): void => {
  refs = next;
};

export async function takePicture(): Promise<string | null> {
  if (!refs?.view.current) return null;
  const image = await makeImageFromView(refs.view as Parameters<typeof makeImageFromView>[0]);
  if (!image) return null;
  try {
    const source = await services.assets.temporary(
      `stage-picture-${++count}.jpg`,
      image.encodeToBytes(ImageFormat.JPEG, 92),
    );
    return typeof source === 'number' ? null : source.uri;
  } finally {
    image.dispose();
  }
}
