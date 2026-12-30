import type { TextStyle } from 'react-native';
import { Platform } from 'react-native';

/** Lines of about the same length, as a printer sets them: no single word is left over on the last one. Android, iPhone and browsers each call it something else. */
export const EVEN = {
  textBreakStrategy: 'balanced',
  lineBreakStrategyIOS: 'push-out',
  style: Platform.OS === 'web' ? ({ textWrap: 'balance' } as TextStyle) : undefined,
} as const;
