/** Keychain (iOS) and Keystore (Android). Never leaves this phone, neither through a backup nor to a new phone. */
import * as SecureStore from 'expo-secure-store';
import type { SecureStorage } from '../../contracts/services.ts';

const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const secure: SecureStorage = {
  async get(key) {
    try {
      return await SecureStore.getItemAsync(key, OPTIONS);
    } catch {
      // Android drops the key when the lock screen of the phone changes. What it protected cannot be read any more.
      await SecureStore.deleteItemAsync(key, OPTIONS).catch(() => undefined);
      return null;
    }
  },
  set: (key, value) => SecureStore.setItemAsync(key, value, OPTIONS),
  remove: (key) => SecureStore.deleteItemAsync(key, OPTIONS),
};
