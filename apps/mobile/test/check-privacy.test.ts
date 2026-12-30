import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { LANGUAGES } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import english from '../plugins/texts/en.json';
import rules from '../privacy-rules.json';
import {
  broughtByLibraries,
  deafSwitches,
  fromZip,
  permissionsIn,
  switchesIn,
} from '../scripts/privacy/library-manifests.ts';
import { androidProblems, iosProblems, type NativeConfig, sourceProblems } from '../scripts/privacy/problems.ts';
import { isTracker, type Lock, packagesOf } from '../scripts/privacy/trackers.ts';

const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/** The settings of an app that keeps every promise. */
function goodConfig(): NativeConfig {
  return {
    extra: { location: 'adult' },
    ios: {
      privacyManifests: {
        NSPrivacyTracking: false,
        NSPrivacyTrackingDomains: [],
        NSPrivacyCollectedDataTypes: [{ NSPrivacyCollectedDataTypeTracking: false }],
      },
    },
    _internal: {
      modResults: {
        android: {
          manifest: {
            manifest: {
              'uses-permission': [
                { $: { 'android:name': 'android.permission.CAMERA' } },
                { $: { 'android:name': 'android.permission.RECORD_AUDIO', 'tools:node': 'remove' } },
              ],
              application: [
                {
                  $: {
                    'android:allowBackup': 'false',
                    'android:usesCleartextTraffic': 'false',
                    'android:dataExtractionRules': '@xml/data_extraction_rules',
                  },
                  'meta-data': [
                    { $: { 'android:name': 'com.reactvision.ViroTelemetryEnabled', 'android:value': 'false' } },
                  ],
                },
              ],
            },
          },
          gradleProperties: ['barcode', 'document'].map((kind) => ({
            type: 'property',
            key: `expo.camera.${kind}-scanner-enabled`,
            value: 'false',
          })),
        },
        ios: {
          infoPlist: { NSCameraUsageDescription: 'Your Brumigos', ViroTelemetryEnabled: false },
          entitlements: {},
        },
      },
    },
  };
}
const android = (
  change: (config: NativeConfig) => void,
  brought: [string, string][] = [],
  withLocation = true,
  deaf: [string, string][] = [],
): string[] => {
  const config = goodConfig();
  change(config);
  return androidProblems(config, new Map(brought), rules.android, withLocation, new Map(deaf));
};
const ios = (change: (config: NativeConfig) => void): string[] => {
  const config = goodConfig();
  change(config);
  return iosProblems(config, rules.ios);
};
const application = (config: NativeConfig) => {
  const found = config._internal.modResults.android.manifest.manifest.application?.[0];
  if (!found) throw new Error('no application');
  return found;
};

describe('libraries that watch people', () => {
  it.each([
    '@sentry/react-native',
    'posthog-react-native',
    'react-native-adjust',
    'expo-insights',
    '@react-native-firebase/analytics',
    'react-native-google-mobile-ads',
    'vexo-analytics',
  ])('knows %s', (name) => expect(isTracker(name)).toBe(true));
  it.each([
    'expo-camera',
    'react-native-reanimated',
    '@reactvision/react-viro',
    'zustand',
    'expo-notifications',
    'adjusted-colors',
  ])('leaves %s alone', (name) => expect(isTracker(name)).toBe(false));

  it('finds what a harmless library brings along, but not what another workspace uses', () => {
    const lock: Lock = {
      packages: {
        'apps/mobile': { dependencies: { nice: '1', '@game/core': '1' } },
        'apps/admin': { dependencies: { 'mixpanel-browser': '1' } },
        'packages/core': { dependencies: { small: '1' } },
        'node_modules/@game/core': { link: true, resolved: 'packages/core' },
        'node_modules/nice': { dependencies: { posthog: '1' } },
        'node_modules/nice/node_modules/posthog': {},
        'node_modules/small': {},
        'node_modules/mixpanel-browser': {},
      },
    };
    const packages = packagesOf(lock, 'apps/mobile');
    expect([...packages.keys()].sort()).toEqual(['@game/core', 'nice', 'posthog', 'small']);
    expect(packages.get('@game/core')).toBe('packages/core');
    expect([...packages.keys()].filter(isTracker)).toEqual(['posthog']);
  });
});

describe('Android settings', () => {
  it('has nothing to say about a good app', () => expect(android(() => {})).toEqual([]));

  it('refuses a permission that a library brings along', () => {
    expect(android(() => {}, [['android.permission.READ_CONTACTS', 'expo-contacts']])).toEqual([
      'asks for android.permission.READ_CONTACTS (from expo-contacts)',
    ]);
    expect(android(() => {}, [['android.permission.RECORD_AUDIO', 'viro']])).toEqual([]);
  });

  it('allows no location at all in the version without location', () => {
    const fine: [string, string] = ['android.permission.ACCESS_FINE_LOCATION', 'expo-location'];
    expect(android(() => {}, [fine], true)).toEqual([]);
    expect(android(() => {}, [fine], false)).toHaveLength(1);
  });

  it('refuses usage reports, backups, open connections and the scanner of Google', () => {
    expect(android((config) => delete application(config)['meta-data'])).toHaveLength(1);
    expect(android((config) => (application(config).$['android:allowBackup'] = 'true'))).toHaveLength(1);
    expect(android((config) => delete application(config).$['android:dataExtractionRules'])).toHaveLength(1);
    expect(android((config) => (application(config).$['android:usesCleartextTraffic'] = 'true'))).toHaveLength(1);
    expect(android((config) => (config._internal.modResults.android.gradleProperties = []))).toHaveLength(2);
  });

  it('refuses a switch that nobody reads', () => {
    const switches: [string, string][] = [
      ['expo.camera.barcode-scanner-enabled', 'expo-camera'],
      ['expo.sqlite.useSQLCipher', 'expo-sqlite'],
    ];
    expect(android(() => {}, [], true, switches)).toEqual([expect.stringContaining('but expo-camera comes finished')]);
  });
});

describe('iPhone settings', () => {
  const plist = (config: NativeConfig) => config._internal.modResults.ios.infoPlist;
  it('has nothing to say about a good app', () => expect(ios(() => {})).toEqual([]));

  it('refuses questions, background work, push messages and tracking', () => {
    for (const key of ['NSContactsUsageDescription', 'NFCReaderUsageDescription'])
      expect(ios((config) => (plist(config)[key] = 'Friends'))).toEqual([`asks for ${key}`]);
    expect(
      ios((config) => (plist(config).NSCameraUsageDescription = 'Allow $(PRODUCT_NAME) to use the camera')),
    ).toHaveLength(1);
    expect(ios((config) => (plist(config).UIBackgroundModes = ['location']))).toHaveLength(1);
    expect(ios((config) => (plist(config).ViroTelemetryEnabled = true))).toHaveLength(1);
    expect(
      ios((config) => (config._internal.modResults.ios.entitlements['aps-environment'] = 'production')),
    ).toHaveLength(1);
    expect(ios((config) => delete config.ios)).toHaveLength(1);
    expect(ios((config) => (config.extra = { iapkitApiKey: 'x' }))).toHaveLength(1);
  });
});

describe('source files', () => {
  const quiet: [string, string] = ['src/stage/Stage.tsx', 'ViroTelemetry.setEnabled(false);'];
  const check = (path: string, text: string) => sourceProblems(new Map([quiet, [path, text]]));

  it('accepts calls through services.net only', () => {
    expect(check('src/services/net/client.ts', 'await fetch(url)')).toEqual([]);
    expect(check('src/features/album/Page.tsx', 'await fetch(url)')).toHaveLength(1);
    expect(check('src/features/album/Page.tsx', 'new WebSocket(url)')).toHaveLength(1);
    expect(check('src/features/album/Page.tsx', 'prefetch(url); refetch()')).toEqual([]);
  });

  it('wants the usage reports of the AR library off, everywhere', () => {
    expect(sourceProblems(new Map())).toEqual(['never calls ViroTelemetry.setEnabled(false)']);
    expect(check('src/x.ts', 'ViroTelemetry.setEnabled(true)')).toHaveLength(1);
    expect(check('src/x.ts', 'ViroTelemetry.setEnabled(allowed)')).toHaveLength(1);
  });

  it('refuses an address for push messages', () =>
    expect(check('src/x.ts', 'await getExpoPushTokenAsync()')).toHaveLength(1));
});

describe('manifests of libraries', () => {
  it('reads permissions however they are written', () => {
    const manifest =
      '<uses-permission android:name="a.B" />\n<uses-permission\n  tools:node="merge" android:name="c.D"/><uses-permission-sdk-23 android:name="e.F"/>';
    expect(permissionsIn(manifest)).toEqual(['a.B', 'c.D', 'e.F']);
  });

  it('reads the switches of a build script', () => {
    const script = `def a = findProperty('expo.x.a') ?: "true"\nif (rootProject.hasProperty("b")) {}\nfindProperty(name)`;
    expect(switchesIn(script)).toEqual(['expo.x.a', 'b']);
  });

  // both stood in the first finished Android app, although our settings were right
  it('knows which of our libraries come finished, and what the build downloads', () => {
    const root = at('../../..');
    const packages = new Map(['expo-camera', 'expo-application'].map((name) => [name, `node_modules/${name}`]));
    const scanner = 'expo.camera.barcode-scanner-enabled';
    expect(deafSwitches(root, packages, []).get(scanner)).toBe('expo-camera');
    expect(deafSwitches(root, packages, ['expo-camera'])).toEqual(new Map());
    expect(deafSwitches(root, packages, ['.*'])).toEqual(new Map());
    expect(broughtByLibraries(root, packages)).toContainEqual([
      'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
      'expo-application',
    ]);
  });

  it('opens an archive', () => {
    const packed = (name: string, text: string, method: 0 | 8, offset: number) => {
      const data = method === 8 ? deflateRawSync(Buffer.from(text)) : Buffer.from(text);
      const local = Buffer.alloc(30);
      local.writeUInt32LE(0x04034b50, 0);
      local.writeUInt16LE(name.length, 26);
      const central = Buffer.alloc(46);
      central.writeUInt32LE(0x02014b50, 0);
      central.writeUInt16LE(method, 10);
      central.writeUInt32LE(data.length, 20);
      central.writeUInt16LE(name.length, 28);
      central.writeUInt32LE(offset, 42);
      return {
        local: Buffer.concat([local, Buffer.from(name), data]),
        central: Buffer.concat([central, Buffer.from(name)]),
      };
    };
    const first = packed('classes.jar', 'code', 0, 0);
    const second = packed('AndroidManifest.xml', '<manifest/>', 8, first.local.length);
    const files = Buffer.concat([first.local, second.local]);
    const table = Buffer.concat([first.central, second.central]);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(2, 10);
    end.writeUInt32LE(table.length, 12);
    end.writeUInt32LE(files.length, 16);
    const zip = Buffer.concat([files, table, end]);
    expect(fromZip(zip, 'classes.jar')).toBe('code');
    expect(fromZip(zip, 'AndroidManifest.xml')).toBe('<manifest/>');
    expect(fromZip(zip, 'missing')).toBeNull();
    expect(fromZip(Buffer.from('not a zip'), 'missing')).toBeNull();
  });
});

describe('the real app', () => {
  it('keeps every promise', { timeout: 60_000 }, () => {
    const out = execFileSync(process.execPath, [at('../scripts/check-privacy.mjs')], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    expect(out).toContain('nothing to complain about');
  });

  const textsIn = (id: string): typeof english =>
    JSON.parse(readFileSync(at(`../plugins/texts/${id}.json`), 'utf8')) as typeof english;

  it('explains every permission in every language', () => {
    for (const { id } of LANGUAGES) {
      expect(existsSync(at(`../plugins/texts/${id}.json`)), id).toBe(true);
      const texts = textsIn(id);
      expect(Object.keys(texts).sort(), id).toEqual(Object.keys(english).sort());
      for (const text of Object.values(texts)) expect(text.length, `${id}: ${text}`).toBeGreaterThan(20);
    }
  });

  it('asks for the position with both reasons: the place of the globe and the live map', () => {
    expect(textsIn('en').location).toMatch(/globe.*live map/);
    expect(textsIn('es').location).toMatch(/globo.*mapa en vivo/);
  });
});
