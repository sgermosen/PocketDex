/** What would break the promises of docs/SECURITY.md. Pure functions, so that a test can plant every mistake. */

export interface Rules {
  android: { permissions: Record<string, string>; mustBeOff: Record<string, string> };
  ios: { usageDescriptions: Record<string, string>; backgroundModes: string[]; mustBeOff: Record<string, string> };
}

type Attributes = Record<string, string | undefined>;
interface Entry {
  $: Attributes;
}
/** The parts of `expo config --type introspect` that matter here. */
export interface NativeConfig {
  extra?: Record<string, unknown>;
  ios?: {
    privacyManifests?: {
      NSPrivacyTracking?: boolean;
      NSPrivacyTrackingDomains?: string[];
      NSPrivacyCollectedDataTypes?: Record<string, unknown>[];
    };
  };
  _internal: {
    modResults: {
      android: {
        manifest: {
          manifest: {
            'uses-permission'?: Entry[];
            application?: (Entry & Partial<Record<string, Entry[] | Attributes>>)[];
          };
        };
        gradleProperties: { type: string; key?: string; value?: string }[];
      };
      ios: { infoPlist: Record<string, unknown>; entitlements: Record<string, unknown> };
    };
  };
}

const LOCATION = /\.ACCESS_\w*LOCATION$/;
/** The store wants to know why a library could ask, although it never does. The texts say exactly that. */
const NEVER_ASKED = new Set(['NSMicrophoneUsageDescription', 'NSPhotoLibraryUsageDescription']);
/** ML Kit reports to Google. Both switches are read by the build script of expo-camera. */
const SCANNERS = ['expo.camera.barcode-scanner-enabled', 'expo.camera.document-scanner-enabled'];

/**
 * brought: the permissions that libraries declare in their own manifests, with the name of the library.
 * deaf: the switches that nobody reads because their library comes finished, with the name of the library.
 */
export function androidProblems(
  config: NativeConfig,
  brought: Map<string, string>,
  rules: Rules['android'],
  withLocation: boolean,
  deaf: Map<string, string> = new Map(),
): string[] {
  const problems: string[] = [];
  const { manifest, gradleProperties } = config._internal.modResults.android;
  const entries = manifest.manifest['uses-permission'] ?? [];
  const removed = new Set(entries.filter(({ $ }) => $['tools:node'] === 'remove').map(({ $ }) => $['android:name']));
  const asked = new Map([
    ...brought,
    ...entries.map(({ $ }) => [$['android:name'] ?? '', 'the configuration'] as const),
  ]);
  for (const [name, who] of asked) {
    if (removed.has(name)) continue;
    if (!(name in rules.permissions)) problems.push(`asks for ${name} (from ${who})`);
    else if (!withLocation && LOCATION.test(name))
      problems.push(`asks for ${name} although LOCATION=off (from ${who})`);
  }

  const application = manifest.manifest.application?.[0];
  const metaData = (application?.['meta-data'] as Entry[] | undefined) ?? [];
  for (const [name, why] of Object.entries(rules.mustBeOff)) {
    if (metaData.find(({ $ }) => $['android:name'] === name)?.$['android:value'] !== 'false')
      problems.push(`does not switch off ${name}: ${why}`);
  }
  if (application?.$['android:allowBackup'] !== 'false')
    problems.push('lets the system copy its data to a cloud backup');
  if (!application?.$['android:dataExtractionRules']) problems.push('lets Android 12 copy its data to another phone');
  if (application?.$['android:usesCleartextTraffic'] !== 'false')
    problems.push('allows connections without encryption');
  for (const key of SCANNERS) {
    if (gradleProperties.find((line) => line.key === key)?.value !== 'false')
      problems.push(`contains the code scanner of Google (${key})`);
  }
  for (const { key = '' } of gradleProperties) {
    if (deaf.has(key))
      problems.push(
        `sets ${key}, but ${deaf.get(key)} comes finished and never reads it: name it in package.json, expo.autolinking.android.buildFromSource`,
      );
  }
  return problems;
}

export function iosProblems(config: NativeConfig, rules: Rules['ios']): string[] {
  const problems: string[] = [];
  const { infoPlist, entitlements } = config._internal.modResults.ios;
  for (const [key, text] of Object.entries(infoPlist)) {
    // NFC does not begin with NS, and the exact position for a moment ends in another way
    if (!/UsageDescription/.test(key)) continue;
    if (!(key in rules.usageDescriptions) && !NEVER_ASKED.has(key)) problems.push(`asks for ${key}`);
    if (String(text).includes('$(PRODUCT_NAME)'))
      problems.push(`explains ${key} with the text of a library instead of ours`);
  }
  for (const mode of (infoPlist.UIBackgroundModes as string[] | undefined) ?? []) {
    if (!rules.backgroundModes.includes(mode)) problems.push(`works in the background (${mode})`);
  }
  for (const [name, why] of Object.entries(rules.mustBeOff)) {
    if (infoPlist[name] !== false) problems.push(`does not switch off ${name}: ${why}`);
  }
  if ('aps-environment' in entitlements) problems.push('can receive push messages');
  const manifest = config.ios?.privacyManifests;
  if (manifest?.NSPrivacyTracking !== false || manifest.NSPrivacyTrackingDomains?.length)
    problems.push('declares tracking in its privacy manifest');
  if (manifest?.NSPrivacyCollectedDataTypes?.some((type) => type.NSPrivacyCollectedDataTypeTracking !== false)) {
    problems.push('declares data for tracking in its privacy manifest');
  }
  if (config.extra?.iapkitApiKey) problems.push('sends receipts to a company instead of our own server (iapkitApiKey)');
  return problems;
}

/** Everything goes through services.net, which refuses positions. These may touch the network themselves, and why. */
const NETWORK: Record<string, string> = {
  'src/services/': 'the gate itself',
  'src/stage/files/bytes.ts': 'reads a model out of the bundle of the harness',
};
const CALLS_THE_NETWORK = /\bfetch\(|\bnew (XMLHttpRequest|WebSocket|EventSource)\b|\bsendBeacon\(/;
const PUSH = /\b(getExpoPushTokenAsync|getDevicePushTokenAsync|subscribeToTopicAsync)\b/;

/** files: path from the app folder and text of every source file. */
export function sourceProblems(files: Map<string, string>): string[] {
  const problems: string[] = [];
  let quiet = false;
  for (const [path, text] of files) {
    if (/ViroTelemetry\s*\.\s*setEnabled\(\s*false\s*\)/.test(text)) quiet = true;
    if (/ViroTelemetry\s*\.\s*setEnabled\(\s*(?!false)/.test(text))
      problems.push(`switches the usage reports of the AR library on (${path})`);
    if (PUSH.test(text)) problems.push(`asks for a push address of this phone (${path})`);
    if (/EXPO_PUBLIC_USE_RN_FETCH/.test(text))
      problems.push(`replaces the network layer that keeps cookies out (${path})`);
    if (CALLS_THE_NETWORK.test(text) && !Object.keys(NETWORK).some((allowed) => path.startsWith(allowed))) {
      problems.push(`calls the network without services.net, which refuses positions (${path})`);
    }
  }
  if (!quiet) problems.push('never calls ViroTelemetry.setEnabled(false)');
  return problems;
}
