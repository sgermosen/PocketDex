import { useCallback } from 'react';
import type { FrameInfo, SharedValue } from 'react-native-reanimated';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { useTheme } from '../../ui/index.ts';

/** Seconds that simply go by, for everything that lives without being touched. They stand still in calm motion. */
export function useAmbient(): SharedValue<number> {
  const { calm } = useTheme();
  const time = useSharedValue(0);
  const frame = useCallback(
    ({ timeSincePreviousFrame }: FrameInfo) => {
      'worklet';
      time.value += Math.min(50, timeSincePreviousFrame ?? 16) / 1000;
    },
    [time],
  );
  useFrameCallback(frame, !calm);
  return time;
}
