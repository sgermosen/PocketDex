import { describe, expect, it } from 'vitest';
import { forgetPictures } from '../../src/fx/forget-pictures.ts';

/** Skia in the browser: a canvas keeps its last picture while it sleeps and draws it first of all when it wakes up. */
function browser() {
  const pictures: Record<string, string | null> = { heart: 'a warm heart', mist: 'a little mist' };
  const skia = {
    views: {} as Record<string, { setPicture(picture: null): void }>,
    unregisterView(id: string) {
      delete this.views[id];
    },
  };
  for (const id of Object.keys(pictures))
    skia.views[id] = {
      setPicture: (picture) => {
        pictures[id] = picture;
      },
    };
  return { skia, pictures };
}

describe('a canvas that falls asleep', () => {
  it('forgets its picture, because that one is thrown away', () => {
    const { skia, pictures } = browser();
    forgetPictures(skia);
    skia.unregisterView('heart');
    expect(pictures).toEqual({ heart: null, mist: 'a little mist' });
  });

  it('is still taken off the list of Skia', () => {
    const { skia } = browser();
    forgetPictures(skia);
    skia.unregisterView('heart');
    expect(Object.keys(skia.views)).toEqual(['mist']);
  });

  it('may do so twice', () => {
    const { skia } = browser();
    forgetPictures(skia);
    skia.unregisterView('heart');
    expect(() => skia.unregisterView('heart')).not.toThrow();
  });
});
