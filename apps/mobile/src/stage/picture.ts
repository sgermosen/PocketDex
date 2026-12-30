/** Harness version: the web renderer can copy its own canvas. */
import type { RefObject } from 'react';

interface WebNavigator {
  sceneNavigator: { takeScreenshot(name: string, save: boolean): Promise<{ success: boolean; url: string }> };
}
export interface PictureRefs {
  view: RefObject<unknown>;
  navigator: RefObject<unknown>;
}
let refs: PictureRefs | null = null;
export const setPictureRefs = (next: PictureRefs | null): void => {
  refs = next;
};

/** A picture lives only as long as it is needed: the next one, or `forgetPicture`, lets it go. */
let last: string | null = null;
export async function forgetPicture(): Promise<void> {
  if (last) URL.revokeObjectURL(last);
  last = null;
}

export async function takePicture(): Promise<string | null> {
  const navigator = refs?.navigator.current as WebNavigator | null | undefined;
  if (!navigator) return null;
  const { success, url } = await navigator.sceneNavigator.takeScreenshot('stage', false);
  if (!success) return null;
  await forgetPicture();
  last = url;
  return url;
}
