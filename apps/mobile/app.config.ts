/**
 * What iOS and Android have to know before the first line of the game runs. Names and store ids come from /brand.json,
 * everything that differs between builds from the environment: see .env.example.
 *
 * Own plugins stand first in the list. Expo works through it from the end, so they have the last word.
 */
import type { ExpoConfig } from 'expo/config';
import brand from '../../brand.json';
import app from './package.json';
import en from './plugins/texts/en.json';
import es from './plugins/texts/es.json';
import unwanted from './plugins/unwanted-permissions.json';

/** One file per language of @game/i18n. */
const TEXTS = { en, es };
type SystemTexts = typeof en;

const { env } = process;
/** The same phone can hold the game from the store and the one that is being written. */
const development = env.APP_VARIANT === 'development';
/** LOCATION=off: a game without the live map, for stores that do not allow a family app to know the position. */
const withLocation = env.LOCATION !== 'off';
const buildNumber = Number.parseInt(env.BUILD_NUMBER || '1', 10);
if (!(buildNumber > 0)) throw new Error('BUILD_NUMBER has to be a whole number from 1');

const id = (chosen: string | undefined, usual: string): string => chosen || `${usual}${development ? '.dev' : ''}`;
const scheme = brand.game.toLowerCase().replace(/[^a-z0-9]+/g, '');

const infoPlistTexts = (texts: SystemTexts) => ({
  NSCameraUsageDescription: texts.camera,
  NSMotionUsageDescription: texts.motion,
  NSLocationWhenInUseUsageDescription: withLocation ? texts.location : texts.locationNever,
  NSPhotoLibraryAddUsageDescription: texts.savePhotos,
  NSFaceIDUsageDescription: texts.faceId,
  // Never asked for, but the store refuses apps whose libraries could ask and that do not say why
  NSPhotoLibraryUsageDescription: texts.readPhotos,
  NSMicrophoneUsageDescription: texts.microphone,
});
const usual = infoPlistTexts(en);

/** The same answers as in docs/legal/STORE_FORMS.md, section 2. */
const collected = (type: string, ...purposes: string[]) => ({
  NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${type}`,
  NSPrivacyCollectedDataTypeLinked: true,
  NSPrivacyCollectedDataTypeTracking: false,
  NSPrivacyCollectedDataTypePurposes: purposes.map((purpose) => `NSPrivacyCollectedDataTypePurpose${purpose}`),
});
const reasons = (api: string, ...codes: string[]) => ({
  NSPrivacyAccessedAPIType: `NSPrivacyAccessedAPICategory${api}`,
  NSPrivacyAccessedAPITypeReasons: codes,
});

/** Buttons of Android's own dialogs and the symbol of a reminder. Same as in src/ui/theme/colours.ts. */
const CORAL = '#e4574c';
const SPLASH = { backgroundColor: '#171a3a', image: './assets/splash.png', resizeMode: 'contain' };

const config: ExpoConfig = {
  name: development ? `${brand.game} Dev` : brand.game,
  slug: scheme,
  version: env.APP_VERSION || app.version,
  scheme,
  platforms: ['ios', 'android', 'web'],
  orientation: 'portrait',
  icon: './assets/icon.png',
  primaryColor: CORAL,
  locales: Object.fromEntries(
    Object.entries(TEXTS).map(([language, texts]) => [language, { ios: infoPlistTexts(texts) }]),
  ),
  extra: {
    location: withLocation ? 'adult' : 'off',
    ...(env.EAS_PROJECT_ID ? { eas: { projectId: env.EAS_PROJECT_ID } } : {}),
  },
  ios: {
    bundleIdentifier: id(env.IOS_BUNDLE_ID, brand.ios.bundleId),
    buildNumber: String(buildNumber),
    icon: { light: './assets/icon.png', dark: './assets/icon-dark.png', tinted: './assets/icon-tinted.png' },
    supportsTablet: true,
    // the only way to stay in portrait format on an iPad
    requireFullScreen: true,
    userInterfaceStyle: 'light',
    // encryption only as the system and the open standards bring it, so there is nothing to declare
    config: { usesNonExemptEncryption: false },
    infoPlist: { CFBundleAllowMixedLocalizations: true },
    entitlements: {
      'com.apple.developer.devicecheck.appattest-environment': development ? 'development' : 'production',
    },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
      NSPrivacyCollectedDataTypes: [
        collected('EmailAddress', 'AppFunctionality'),
        collected('Name', 'AppFunctionality'),
        collected('Fitness', 'AppFunctionality', 'Analytics'),
        collected('GameplayContent', 'AppFunctionality'),
        collected('UserID', 'AppFunctionality'),
        collected('DeviceID', 'AppFunctionality'),
        collected('PurchaseHistory', 'AppFunctionality', 'Analytics'),
        collected('ProductInteraction', 'AppFunctionality', 'Analytics'),
        collected('OtherDataTypes', 'AppFunctionality', 'ProductPersonalization'),
      ],
      NSPrivacyAccessedAPITypes: [
        reasons('UserDefaults', 'CA92.1'),
        reasons('FileTimestamp', '0A2A.1', '3B52.1', 'C617.1'),
        reasons('DiskSpace', 'E174.1', '85F4.1'),
        reasons('SystemBootTime', '35F9.1'),
      ],
    },
  },
  android: {
    package: id(env.ANDROID_PACKAGE, brand.android.package),
    versionCode: buildNumber,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-foreground.png',
      backgroundImage: './assets/adaptive-background.png',
      monochromeImage: './assets/adaptive-monochrome.png',
    },
    allowBackup: false,
    blockedPermissions: [
      ...Object.keys(unwanted),
      ...(withLocation ? [] : ['android.permission.ACCESS_COARSE_LOCATION', 'android.permission.ACCESS_FINE_LOCATION']),
    ],
  },
  web: { bundler: 'metro', output: 'single' },
  plugins: [
    './plugins/family-game.ts',
    './plugins/quiet-libraries.ts',
    './plugins/repair-engine.ts',
    './plugins/repair-sound.ts',
    './plugins/backup-rules.ts',
    [
      'expo-build-properties',
      {
        android: {
          minSdkVersion: 26,
          // the AR library has code for these two only, and no phone needs others
          buildArchs: ['armeabi-v7a', 'arm64-v8a'],
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          usesCleartextTraffic: false,
          networkInspector: false,
          gifEnabled: false,
        },
        ios: { deploymentTarget: '16.4', networkInspector: false },
      },
    ],
    [
      '@reactvision/react-viro',
      {
        telemetry: false,
        provider: 'none',
        android: { xRMode: ['AR'] },
        ios: {
          cameraUsagePermission: usual.NSCameraUsageDescription,
          microphoneUsagePermission: usual.NSMicrophoneUsageDescription,
          photosPermission: usual.NSPhotoLibraryUsageDescription,
          savePhotosPermission: usual.NSPhotoLibraryAddUsageDescription,
          locationUsagePermission: usual.NSLocationWhenInUseUsageDescription,
        },
      },
    ],
    [
      'expo-camera',
      {
        cameraPermission: usual.NSCameraUsageDescription,
        microphonePermission: usual.NSMicrophoneUsageDescription,
        recordAudioAndroid: false,
        // ML Kit would report to Google. iPhones read codes without it, for Android there is services/scanner
        barcodeScannerEnabled: false,
      },
    ],
    [
      'expo-audio',
      {
        microphonePermission: usual.NSMicrophoneUsageDescription,
        recordAudioAndroid: false,
        enableBackgroundPlayback: false,
        enableBackgroundRecording: false,
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission: usual.NSLocationWhenInUseUsageDescription,
        locationAlwaysAndWhenInUsePermission: false,
        locationAlwaysPermission: false,
        locationFullAccuracyPermission: false,
        motionUsagePermission: usual.NSMotionUsageDescription,
        isIosBackgroundLocationEnabled: false,
        isAndroidBackgroundLocationEnabled: false,
        isAndroidForegroundServiceEnabled: false,
      },
    ],
    ['expo-sensors', { motionPermission: usual.NSMotionUsageDescription }],
    [
      'expo-media-library',
      {
        photosPermission: usual.NSPhotoLibraryUsageDescription,
        savePhotosPermission: usual.NSPhotoLibraryAddUsageDescription,
        granularPermissions: [],
      },
    ],
    ['expo-local-authentication', { faceIDPermission: usual.NSFaceIDUsageDescription }],
    ['expo-secure-store', { faceIDPermission: usual.NSFaceIDUsageDescription, configureAndroidBackup: false }],
    ['expo-notifications', { icon: './assets/notification.png', color: CORAL, enableRemoteNotifications: false }],
    [
      'expo-splash-screen',
      {
        ...SPLASH,
        imageWidth: 200,
        // Android cuts everything outside a circle of 192: the corners of the wooden foot would be gone
        android: { ...SPLASH, imageWidth: 176 },
      },
    ],
    ['expo-localization', { supportedLocales: Object.keys(TEXTS) }],
    // otherwise a debug build looks which shop the connected device belongs to
    ['expo-iap', { android: { store: 'play' } }],
    'expo-asset',
    'expo-font',
    'expo-image',
    'expo-sharing',
    'expo-sqlite',
    'expo-status-bar',
  ],
};

export default config;
