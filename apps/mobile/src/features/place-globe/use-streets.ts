/** The picture of the streets: when it is painted, where it lies, and when it is thrown away. */
import type { LatLng } from '@game/core';
import type { SkImage } from '@shopify/react-native-skia';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PixelRatio } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { useSharedValue } from 'react-native-reanimated';
import { createPainter } from './painter.ts';
import type { Frame } from './placing.ts';
import type { Squares } from './squares.ts';

/** So much wider and higher than the window is the picture: a finger can push it for a while before the next one is needed. */
const ROOM = 1.7;
/** The old picture is still on the screen in the moment when the new one is laid down. */
const FAREWELL_MS = 1_000;
const retire = (image: SkImage | null): void => {
  if (image) setTimeout(() => image.dispose(), FAREWELL_MS);
};

export interface Laid extends Frame {
  image: SkImage;
}
export interface Streets {
  laid: Laid | null;
  /** For the finger, which lives on another thread: what the picture shows, and whether the next one is on its way already. */
  shown: SharedValue<Frame | null>;
  busy: SharedValue<boolean>;
  /** Paints what can be seen through this window. Whoever asks later wins. */
  paint(window: Frame): Promise<void>;
}

export function useStreets(ground: LatLng, squares: Squares): Streets {
  const [painter] = useState(createPainter);
  const [laid, setLaid] = useState<Laid | null>(null);
  const image = useRef<SkImage | null>(null);
  const latest = useRef(0);
  const shown = useSharedValue<Frame | null>(null);
  const busy = useSharedValue(false);

  const paint = useCallback(
    async (window: Frame): Promise<void> => {
      const mine = ++latest.current;
      const { here } = squares.store.getState();
      const frame = { ...window, width: window.width * ROOM, height: window.height * ROOM };
      busy.value = true;
      // without a picture the globe can be placed all the same
      const picture = here.length
        ? await painter.paint(here, { ...frame, ground, density: PixelRatio.get() }).catch(() => null)
        : null;
      if (mine !== latest.current) {
        picture?.dispose();
        return;
      }
      busy.value = false;
      if (!picture) return;
      shown.value = frame;
      retire(image.current);
      image.current = picture;
      setLaid({ ...frame, image: picture });
    },
    [ground, squares, painter, shown, busy],
  );

  // also while another screen lies above this one: a town takes a lot of room
  useEffect(
    () => () => {
      latest.current++;
      painter.forget();
      retire(image.current);
      image.current = null;
      shown.value = null;
      busy.value = false;
      setLaid(null);
    },
    [painter, shown, busy],
  );
  return { laid, shown, busy, paint };
}
