import type { StyleProp, ViewStyle } from 'react-native';

export interface CodeScannerProps {
  /** The text of a QR code. A code that stays in front of the camera is reported once. */
  onCode(text: string): void;
  /** The camera could not be opened, for example because another app has it. */
  onProblem?(): void;
  /** Stops looking, for example while the answer is on the screen. */
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}
