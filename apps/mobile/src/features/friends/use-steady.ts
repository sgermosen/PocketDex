import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { useTheme } from '../../ui/index.ts';

/** true = no gesture is needed: whoever has big buttons or listens to a screen reader shakes with a button. */
export function useSteady(): boolean {
  const { bigButtons } = useTheme();
  const [listens, setListens] = useState(false);
  useEffect(() => {
    // a browser always says yes
    if (Platform.OS === 'web') return;
    void AccessibilityInfo.isScreenReaderEnabled().then(setListens);
    const watching = AccessibilityInfo.addEventListener('screenReaderChanged', setListens);
    return () => watching.remove();
  }, []);
  return bigButtons || listens;
}
