import type { ComponentRef } from 'react';
import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useArrived } from '../nav/index.ts';

/** The free middle of the screen, in points of the window. */
export interface Room {
  middle: number;
  height: number;
}

/** Reports where the free middle of the screen lies, as soon as the screen itself stands still. */
export function Middle({ onRoom }: { onRoom(room: Room): void }) {
  const arrived = useArrived();
  const place = useRef<ComponentRef<typeof View>>(null);
  const latest = useRef(onRoom);
  latest.current = onRoom;
  const measure = useCallback((): void => {
    if (!arrived) return;
    place.current?.measureInWindow((_x, y, _width, height) => {
      if (height > 0) latest.current({ middle: y + height / 2, height });
    });
  }, [arrived]);
  // once when it has arrived, afterwards whenever the room gets bigger or smaller
  useEffect(measure, [measure]);
  return (
    <View
      ref={place}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={measure}
      collapsable={false}
      aria-hidden
    />
  );
}
