/** The part of Skia in the browser that knows all canvases. */
export interface Canvases {
  views: Record<string, { setPicture(picture: null): void }>;
  unregisterView(id: string): void;
}

/**
 * A covered screen sleeps (React's Activity), and Skia throws the pictures of its canvases away. When the screen wakes up, Skia in the
 * browser draws the old picture once more before it has a new one, and the whole screen stumbles over it. So a canvas forgets its
 * picture when it falls asleep.
 */
export function forgetPictures(skia: Canvases): void {
  const fallAsleep = skia.unregisterView;
  skia.unregisterView = (id) => {
    skia.views[id]?.setPicture(null);
    fallAsleep.call(skia, id);
  };
}
