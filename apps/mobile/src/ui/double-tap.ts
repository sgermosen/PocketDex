import type { ViewProps } from 'react-native';
import { Platform } from 'react-native';

type DoubleTap = Pick<
  ViewProps,
  'onAccessibilityTap' | 'accessibilityHint' | 'accessibilityActions' | 'onAccessibilityAction'
>;

/**
 * What the double tap of a screen reader does on something that only listens to gestures. A `Pressable` answers it by itself. Android
 * tells it as an action. The iPhone tells it as a tap, and an action would only be one more line in a menu there, in English.
 * `says` = what will happen, for whoever cannot guess it.
 */
export function doubleTap(act: () => void, says?: string): DoubleTap {
  if (Platform.OS === 'ios') return { onAccessibilityTap: act, ...(says ? { accessibilityHint: says } : {}) };
  return {
    accessibilityActions: [says ? { name: 'activate', label: says } : { name: 'activate' }],
    onAccessibilityAction: () => act(),
  };
}
