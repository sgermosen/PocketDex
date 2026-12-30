/** Everything else that the phone can do. */
import { isARSupportedOnDevice } from '@reactvision/react-viro';
import { requireOptionalNativeModule } from 'expo';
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
import { SECURE } from '../shared/keys.ts';
import { sleep } from '../shared/timing.ts';
import { onBattery, onLowPower } from './battery.ts';
import { copyToChosenFolder, pictureType } from './files.ts';

const AWAKE = 'game';

/** Our own few lines of Kotlin: apps/mobile/modules/hidden-window. null = an iPhone, or an app that was built before they were there. */
const hiddenWindow = requireOptionalNativeModule<{ hide(on: boolean): Promise<boolean> }>('HiddenWindow');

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

/** false = no share sheet on this phone. Closing the sheet again is no mistake. */
async function share(uri: string, type: string): Promise<boolean> {
  if (!(await isAvailableAsync())) return false;
  // iPhones look at the ending of the file, and would add a second one if they were told
  await shareAsync(uri, Platform.OS === 'android' ? { mimeType: type } : {});
  return true;
}

/** Android 11 and newer let an app add its own pictures. Before, that needed the right to change all files of the phone. */
const canAddPictures = Platform.OS === 'ios' || Number(Platform.Version) >= 30;

export function createDevice(secure: SecureStorage): DeviceService {
  let id: Promise<string> | null = null;
  let ar: Promise<'full' | 'none'> | null = null;

  return {
    /** Made up by the app at its first start. Says nothing about the phone and is gone when the app is removed. */
    id() {
      id ??= (async () => {
        // it is asked for when somebody signs in. A vault that never tells the old number must not keep a family out: a new one is as good
        const known = await secure.get(SECURE.deviceId).catch(() => null);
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
    hidden: async (on) => (await hiddenWindow?.hide(on).catch(() => false)) ?? false,
    onBattery,
    onLowPower,
    async confirmGrownUp(reason, options) {
      const level = options?.question
        ? SecurityLevel.NONE
        : await getEnrolledLevelAsync().catch(() => SecurityLevel.NONE);
      if (level === SecurityLevel.NONE) return grownUpGate.ask(reason);
      const answer = await authenticateAsync({
        promptMessage: reason,
        cancelLabel: texts()('common.button.cancel'),
        disableDeviceFallback: false,
      });
      // no lock after all, or the sensor is broken: ask ourselves instead of locking the family out
      if (!answer.success && ['not_enrolled', 'not_available', 'passcode_not_set'].includes(answer.error))
        return grownUpGate.ask(reason);
      return answer.success;
    },
    shareImage: async (uri) => void (await share(uri, pictureType(uri))),
    async saveImage(uri) {
      try {
        if (!canAddPictures) return await copyToChosenFolder(uri);
        // "true": only to add pictures, never to look at the others
        if (Platform.OS === 'ios' && !(await requestPermissionsAsync(true)).granted) return false;
        await Asset.create(uri);
        return true;
      } catch (error) {
        console.warn('The picture was not saved', error);
        return false;
      }
    },
    async openLink(url) {
      try {
        // canOpenURL() is no help: new phones answer "no" to it although the page opens
        await Linking.openURL(url);
        return true;
      } catch {
        return false;
      }
    },
    shareFile: share,
    openSettings() {
      Linking.openSettings().catch(() => undefined);
    },
  };
}
