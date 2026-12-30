/** Reminders that the family set itself. Written and shown on this phone; there is no push service behind them. */

import { createTranslator } from '@game/i18n';
import type { NotificationPermissionsStatus } from 'expo-notifications';
import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  dismissNotificationAsync,
  getPermissionsAsync,
  IosAuthorizationStatus,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Platform } from 'react-native';
import type { NotificationService, Permission } from '../../contracts/services.ts';
import { permissionOf } from './permission.ts';

const CHANNEL = 'reminders';
/** Shown in the settings of Android. The name of the game is the same in every language. */
const CHANNEL_NAME = createTranslator('en')('common.word.game');

// whoever is playing right now needs no reminder to play
setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** iOS also has 'provisional': quiet notifications without a question. */
const read = (p: NotificationPermissionsStatus): Permission =>
  p.ios?.status === IosAuthorizationStatus.PROVISIONAL ? 'granted' : permissionOf(p);

/** Android 13 shows its question only after a channel exists. */
async function channel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await setNotificationChannelAsync(CHANNEL, {
    name: CHANNEL_NAME,
    importance: AndroidImportance.DEFAULT,
    showBadge: false,
  });
}

export const notifications: NotificationService = {
  status: async () => read(await getPermissionsAsync()),
  async request() {
    await channel();
    return read(await requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } }));
  },
  async schedule({ id, title, body, at }) {
    if (at <= Date.now()) return;
    await channel();
    await scheduleNotificationAsync({
      identifier: id,
      content: { title, body },
      trigger: { type: SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  },
  async cancel(id) {
    await cancelScheduledNotificationAsync(id);
    await dismissNotificationAsync(id);
  },
};
