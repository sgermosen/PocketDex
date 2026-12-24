/** Everything else that the phone can do. */
import { isARSupportedOnDevice } from '@reactvision/react-viro';
import { nativeApplicationVersion } from 'expo-application';
import { randomUUID } from 'expo-crypto';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { authenticateAsync, getEnrolledLevelAsync, SecurityLevel } from 'expo-local-authentication';
import { getLocales } from 'expo-localization';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { Linking, Platform } from 'react-native';
import type { DeviceService, SecureStorage } from '../../contracts/services.ts';
import { grownUpGate } from '../grown-up/gate.ts';
import { texts } from '../language.ts';
import { sleep } from '../shared/timing.ts';
import { SECURE } from '../shared/keys.ts';

const AWAKE = 'game';

/** Android asks Google first and may say "not known yet" for a second or two. */
async function askForAr(): Promise<'full' | 'none'> {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return (await isARSupportedOnDevice()).isARSupported ? 'full' : 'none';
    } catch (error) {
      if (!String((error as Error | null)?.message ?? error).includes('TRANSIENT')) return 'none';
      await sleep(400 * (attempt + 1));
    }
  }
  return 'none';
}

/** Saving an own picture needs no permission since Android 11. */
const mustAskToSave = Platform.OS === 'ios' || (Platform.OS === 'android' && Platform.Version < 30);

export function createDevice(secure: SecureStorage): DeviceService {
  let id: Promise<string> | null = null;
  let ar: Promise<'full' | 'none'> | null = null;

  return {
    /** Made up by the app at its first start. Says nothing about the phone and is gone when the app is removed. */
    id() {
      id ??= (async () => {
        const known = await secure.get(SECURE.deviceId);
        if (known) return known;
        const fresh = randomUUID();
        await secure.set(SECURE.deviceId, fresh);
        return fresh;
      })().catch((error) => {
        id = null;
        throw error;
      });
      return id;
    },
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    version: nativeApplicationVersion ?? '0.0.0',
    locales: () => getLocales().map((l) => l.languageTag),
    arSupport() {
      ar ??= askForAr();
      return ar;
    },
    keepAwake(on) {
      (on ? activateKeepAwakeAsync(AWAKE) : deactivateKeepAwake(AWAKE)).catch(() => undefined);
    },
    async confirmGrownUp(reason, options) {
      const level = options?.question ? SecurityLevel.NONE : await getEnrolledLevelAsync().catch(() => SecurityLevel.NONE);
      if (level === SecurityLevel.NONE) return grownUpGate.ask(reason);
      const answer = await authenticateAsync({
        promptMessage: reason,
        cancelLabel: texts()('common.button.cancel'),
        disableDeviceFallback: false,
      });
      // no lock after all, or the sensor is broken: ask ourselves instead of locking the family out
      if (!answer.success && ['not_enrolled', 'not_available', 'passcode_not_set'].includes(answer.error)) return grownUpGate.ask(reason);
      return answer.success;
    },
    async shareImage(uri) {
      if (await isAvailableAsync()) await shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
    },
    async saveImage(uri) {
      if (mustAskToSave && !(await requestPermissionsAsync(true)).granted) return false;
      try {
        await Asset.create(uri);
        return true;
      } catch (error) {
        console.warn('The picture was not saved', error);
        return false;
      }
    },
    openSettings() {
      Linking.openSettings().catch(() => undefined);
    },
  };
}
