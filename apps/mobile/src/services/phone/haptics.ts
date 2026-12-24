/** Small touches in the hand. Android has its own, finer vocabulary; iOS uses the Taptic Engine. */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import type { HapticsService } from '../../contracts/services.ts';

type Kind = Parameters<HapticsService['play']>[0];

const { AndroidHaptics, ImpactFeedbackStyle, NotificationFeedbackType } = Haptics;

const APPLE: Record<Kind, () => Promise<void>> = {
  tick: () => Haptics.selectionAsync(),
  soft: () => Haptics.impactAsync(ImpactFeedbackStyle.Soft),
  light: () => Haptics.impactAsync(ImpactFeedbackStyle.Light),
  medium: () => Haptics.impactAsync(ImpactFeedbackStyle.Medium),
  success: () => Haptics.notificationAsync(NotificationFeedbackType.Success),
  warning: () => Haptics.notificationAsync(NotificationFeedbackType.Warning),
};
const ANDROID: Record<Kind, () => Promise<void>> = {
  tick: () => Haptics.performAndroidHapticsAsync(AndroidHaptics.Clock_Tick),
  soft: () => Haptics.performAndroidHapticsAsync(AndroidHaptics.Keyboard_Tap),
  light: () => Haptics.performAndroidHapticsAsync(AndroidHaptics.Context_Click),
  medium: () => Haptics.performAndroidHapticsAsync(AndroidHaptics.Long_Press),
  success: () => Haptics.performAndroidHapticsAsync(AndroidHaptics.Confirm),
  warning: () => Haptics.performAndroidHapticsAsync(AndroidHaptics.Reject),
};
const touches = Platform.OS === 'android' ? ANDROID : APPLE;

/** A resting heart: 66 beats a minute, the second beat softer and close behind the first. */
const BEAT_MS = 910;
const SECOND_MS = 170;

let enabled = true;
function play(kind: Kind): void {
  if (enabled) touches[kind]().catch(() => undefined);
}

export const haptics: HapticsService = {
  enable(on) {
    enabled = on;
  },
  play,
  heartbeat() {
    let second: ReturnType<typeof setTimeout> | undefined;
    const beat = (): void => {
      play('medium');
      second = setTimeout(() => play('soft'), SECOND_MS);
    };
    beat();
    const timer = setInterval(beat, BEAT_MS);
    return () => {
      clearInterval(timer);
      clearTimeout(second);
    };
  },
};
