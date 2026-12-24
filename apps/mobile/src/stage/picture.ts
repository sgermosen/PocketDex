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

export async function takePicture(): Promise<string | null> {
  const navigator = refs?.navigator.current as WebNavigator | null | undefined;
  if (!navigator) return null;
  const { success, url } = await navigator.sceneNavigator.takeScreenshot('stage', false);
  return success ? url : null;
}
