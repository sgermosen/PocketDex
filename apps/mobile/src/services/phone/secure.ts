/** Keychain (iOS) and Keystore (Android). Never leaves this phone, neither through a backup nor to a new phone. */
import * as SecureStore from 'expo-secure-store';
import type { SecureStorage } from '../../contracts/services.ts';
import { sleep } from '../shared/timing.ts';

const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
/** A phone that is busy refuses its keys, and gives them out a moment later. */
const PAUSES_MS = [150, 600];

export const secure: SecureStorage = {
  /**
   * null = there is nothing. What can never be read again, because the phone has thrown away its key, the library removes by itself. Any other
   * error may pass, so nothing is deleted here and it is told: otherwise one bad moment would sign a family out for good and bring back a place
   * where a parent wants nobody to wait.
   */
  async get(key) {
    for (const pause of PAUSES_MS) {
      try {
        return await SecureStore.getItemAsync(key, OPTIONS);
      } catch {
        await sleep(pause);
      }
    }
    return SecureStore.getItemAsync(key, OPTIONS);
  },
  set: (key, value) => SecureStore.setItemAsync(key, value, OPTIONS),
  remove: (key) => SecureStore.deleteItemAsync(key, OPTIONS),
};
