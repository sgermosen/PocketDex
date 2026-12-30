import { AccessibilityInfo, Platform } from 'react-native';

let on = false;
const remember = (now: boolean): void => {
  on = now;
};
// a browser always says yes
if (Platform.OS !== 'web') {
  void AccessibilityInfo.isScreenReaderEnabled().then(remember);
  AccessibilityInfo.addEventListener('screenReaderChanged', remember);
}

/** Is a screen reader on? The phone takes a moment to answer, so it is asked when the app starts: a game has to know it at once. */
export const readerIsOn = (): boolean => on;
