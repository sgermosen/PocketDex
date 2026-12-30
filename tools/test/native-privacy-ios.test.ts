import { describe, expect, it } from 'vitest';
import configuration from '../../apps/mobile/app.config.ts';
import en from '../../apps/mobile/plugins/texts/en.json' with { type: 'json' };
import es from '../../apps/mobile/plugins/texts/es.json' with { type: 'json' };
import rules from '../../apps/mobile/privacy-rules.json' with { type: 'json' };
import brand from '../../brand.json' with { type: 'json' };
import { entitlementProblems, iosProblems } from '../native-privacy/ios.mjs';
import { schemeOf } from '../native-privacy/shared.mjs';

type Texts = typeof en;
const questions = (texts: Texts, location: keyof Texts = 'location') => ({
  NSCameraUsageDescription: texts.camera,
  NSMotionUsageDescription: texts.motion,
  NSLocationWhenInUseUsageDescription: texts[location],
  NSPhotoLibraryAddUsageDescription: texts.savePhotos,
  NSPhotoLibraryUsageDescription: texts.readPhotos,
  NSMicrophoneUsageDescription: texts.microphone,
  NSFaceIDUsageDescription: texts.faceId,
});
const PLIST: Record<string, unknown> = {
  CFBundleName: 'Mirabrilla',
  CFBundleURLTypes: [{ CFBundleURLSchemes: ['com.example.other'] }, { CFBundleURLSchemes: ['mirabrilla'] }],
  DTPlatformVersion: '26.2',
  ITSAppUsesNonExemptEncryption: false,
  MinimumOSVersion: '16.4',
  UIRequiredDeviceCapabilities: ['arm64'],
  ViroTelemetryEnabled: false,
  ...questions(en),
};
const collected = (...kinds: string[]) => ({
  NSPrivacyTracking: false,
  NSPrivacyCollectedDataTypes: kinds.map((kind) => ({
    NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${kind}`,
    NSPrivacyCollectedDataTypeTracking: false,
  })),
});
const KINDS = Object.keys(rules.ios.privacyData);
const OURS = 'PrivacyInfo.xcprivacy';
const AR = 'ViroReact_privacy.bundle/PrivacyInfo.xcprivacy';
const AR_KINDS = ['DeviceID', 'ProductInteraction', 'OtherDiagnosticData'];
const MANIFESTS: Record<string, object> = {
  [OURS]: collected(...KINDS),
  [AR]: collected(...AR_KINDS),
  'React-Core_privacy.bundle/PrivacyInfo.xcprivacy': { NSPrivacyTracking: false },
};
const CLEAN = {
  plist: PLIST,
  frameworks: ['ViroKit.framework', '/System/Library/Frameworks/ARKit.framework/ARKit', 'ViroReact_privacy.bundle'],
  code: '_OBJC_CLASS_$_RCTLinkingManager',
  script: 'the whole game, getInitialURL' as string | null,
  manifests: MANIFESTS,
  texts: { en: questions(en), es: questions(es) } as Record<string, Record<string, string>>,
};
const check = (change: Partial<typeof CLEAN> = {}): string[] =>
  iosProblems({ ...CLEAN, ...change }, rules, { link: 'mirabrilla', texts: { en, es } });
const withPlist = (change: Record<string, unknown>): string[] => check({ plist: { ...PLIST, ...change } });

/** What is wrong, without what to do about it. */
const wrongIn = (problems: string[]) => problems.map((problem) => problem.split(':')[0]);

describe('the rules for the finished iPhone app', () => {
  it('say the same as the configuration of the app', () => {
    const { ios, scheme, plugins = [] } = configuration;
    const kinds = (ios?.privacyManifests?.NSPrivacyCollectedDataTypes ?? []).map((type) =>
      String(type.NSPrivacyCollectedDataType).replace('NSPrivacyCollectedDataType', ''),
    );
    expect(KINDS).toEqual(kinds);
    expect(kinds).toHaveLength(9);
    expect(schemeOf(brand.game)).toBe(scheme);
    expect(rules.ios.encryption.value).toBe(ios?.config?.usesNonExemptEncryption);
    for (const [name, { value }] of Object.entries(rules.ios.entitlements))
      expect(ios?.entitlements?.[name]).toBe(value);
    const build = plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-build-properties')?.[1];
    expect(build).toMatchObject({
      android: { minSdkVersion: rules.android.minSdk.value },
      ios: { deploymentTarget: rules.ios.minVersion.value },
    });
  });
});

describe('the check of the finished iPhone app', () => {
  it('accepts what was decided', () => {
    expect(check()).toEqual([]);
    // Xcode may write the same as a list with yes and no
    expect(withPlist({ UIRequiredDeviceCapabilities: { arm64: true, arkit: false } })).toEqual([]);
  });

  it('refuses the usage report of the AR library, also when nobody mentioned it', () => {
    for (const ViroTelemetryEnabled of [undefined, true]) {
      const problems = withPlist({ ViroTelemetryEnabled });
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain('does not switch off ViroTelemetryEnabled');
    }
  });

  it('refuses questions that nobody has decided on, background work, open connections and trackers', () => {
    const questions = ['NSContactsUsageDescription', 'NFCReaderUsageDescription'];
    for (const key of [...questions, 'NSLocationTemporaryUsageDescriptionDictionary'])
      expect(wrongIn(withPlist({ [key]: 'x' }))).toEqual([`asks for ${key}`]);
    expect(wrongIn(withPlist({ UIBackgroundModes: ['location'] }))).toEqual(['works in the background (location)']);
    const frameworks = ['/System/Library/Frameworks/AdSupport.framework/AdSupport'];
    expect(wrongIn(check({ frameworks }))).toEqual(['contains AdSupport']);
  });

  it('refuses every way around the encryption, and not what Expo allows for devices in the same Wi-Fi', () => {
    const allows = (rules: Record<string, unknown>) => wrongIn(withPlist({ NSAppTransportSecurity: rules }));
    expect(allows({ NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: true })).toEqual([]);
    for (const rule of [
      { NSAllowsArbitraryLoads: true },
      { NSAllowsArbitraryLoadsInWebContent: true },
      { NSExceptionDomains: { 'example.org': { NSExceptionAllowsInsecureHTTPLoads: true } } },
    ])
      expect(allows(rule)).toEqual([`allows connections without encryption (${Object.keys(rule)[0]})`]);
  });

  it('finds trackers that were built into the program itself', () => {
    const alsoWith = (name: string) => wrongIn(check({ code: `${CLEAN.code} ${name}` }));
    expect(alsoWith('_OBJC_CLASS_$_FIRAnalytics')).toEqual(['contains FIRAnalytics']);
    expect(alsoWith('x ASIdentifierManager x')).toEqual(['contains ASIdentifierManager']);
    // a word of Google's protobuf in the AR engine, and nothing of the company that collects crashes
    expect(alsoWith('22SentrySerialArenaChunkEv')).toEqual([]);
  });

  it('refuses a missing or foreign text in Spanish', () => {
    const { NSCameraUsageDescription, ...rest } = questions(es);
    const without = check({ texts: { en: questions(en), es: rest } });
    const foreign = check({ texts: { en: questions(en), es: { ...rest, NSCameraUsageDescription: en.camera } } });
    for (const problems of [without, foreign]) {
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain('asks for NSCameraUsageDescription without our text in the language "es"');
      expect(problems[0]).toContain('"camera" in apps/mobile/plugins/texts/es.json');
    }
    expect(check({ texts: { en: questions(en) } })).toHaveLength(7);
    expect(check({ texts: { es: questions(es) } })).toHaveLength(7);
    expect(NSCameraUsageDescription).toBe(es.camera);
  });

  it('refuses the text of a library in place of ours, and no text at all', () => {
    const foreign = withPlist({ NSMotionUsageDescription: 'Allow $(PRODUCT_NAME) to access your device motion' });
    expect(foreign).toHaveLength(1);
    expect(foreign[0]).toContain('explains NSMotionUsageDescription with "Allow $(PRODUCT_NAME)');
    expect(withPlist({ NSCameraUsageDescription: undefined }).join()).toContain(
      'explains NSCameraUsageDescription with ""',
    );
  });

  it('accepts the texts that the store wants although the game never asks, but only while they say "never"', () => {
    const problems = withPlist({ NSMicrophoneUsageDescription: 'Your Brumigos can hear you.' });
    expect(wrongIn(problems)).toContain('asks for NSMicrophoneUsageDescription, and nobody has decided on it');
  });

  it('knows a build with LOCATION=off by its text, and wants the same one in both languages', () => {
    const plist = { ...PLIST, NSLocationWhenInUseUsageDescription: en.locationNever };
    const texts = { en: questions(en, 'locationNever'), es: questions(es, 'locationNever') };
    expect(check({ plist, texts })).toEqual([]);
    expect(check({ plist, texts: { ...texts, es: questions(es) } })).toHaveLength(1);
  });

  it('wants to hear about exactly nine kinds of data', () => {
    const say = (...kinds: string[]) => check({ manifests: { ...MANIFESTS, [OURS]: collected(...kinds) } }).join();
    expect(say(...KINDS, 'PreciseLocation')).toContain(
      'says in PrivacyInfo.xcprivacy that it collects PreciseLocation',
    );
    expect(say(...KINDS.filter((kind) => kind !== 'Fitness'))).toContain(
      'does not say in its privacy manifest that it collects Fitness',
    );
    expect(check({ manifests: {} }).join()).toContain('has no privacy manifest');
  });

  it('knows the three lines of the AR library, and refuses a fourth and those of any other library', () => {
    const fourth = check({ manifests: { ...MANIFESTS, [AR]: collected(...AR_KINDS, 'CoarseLocation') } });
    expect(fourth).toHaveLength(1);
    expect(fourth[0]).toContain(`says in ${AR} that it collects CoarseLocation`);
    const other = check({ manifests: { ...MANIFESTS, 'Other.bundle/PrivacyInfo.xcprivacy': collected('DeviceID') } });
    expect(other).toHaveLength(1);
    expect(other[0]).toContain('says in Other.bundle/PrivacyInfo.xcprivacy that it collects DeviceID');
  });

  it('refuses tracking, whoever says so and however it is said', () => {
    const [first, ...others] = collected(...KINDS).NSPrivacyCollectedDataTypes;
    for (const change of [
      { NSPrivacyTracking: true },
      { NSPrivacyTrackingDomains: ['ads.example'] },
      { NSPrivacyCollectedDataTypes: [{ ...first, NSPrivacyCollectedDataTypeTracking: true }, ...others] },
    ])
      expect(wrongIn(check({ manifests: { ...MANIFESTS, [OURS]: { ...MANIFESTS[OURS], ...change } } }))).toEqual([
        'says in PrivacyInfo.xcprivacy that it tracks people',
      ]);
    expect(
      check({ manifests: { ...MANIFESTS, 'Other.framework/PrivacyInfo.xcprivacy': { NSPrivacyTracking: true } } }),
    ).toHaveLength(1);
  });

  it('refuses what keeps the game out of the store or away from phones that can play it', () => {
    for (const ITSAppUsesNonExemptEncryption of [undefined, true])
      expect(withPlist({ ITSAppUsesNonExemptEncryption }).join()).toContain('ITSAppUsesNonExemptEncryption');
    for (const UIRequiredDeviceCapabilities of [['arm64', 'arkit'], { arm64: true, arkit: true }])
      expect(withPlist({ UIRequiredDeviceCapabilities }).join()).toContain(
        'needs arkit, so phones without it do not find the game',
      );
    expect(withPlist({ MinimumOSVersion: '17.0' }).join()).toContain('starts from iOS 17.0 instead of 16.4');
    for (const DTPlatformVersion of ['18.5', undefined])
      expect(withPlist({ DTPlatformVersion }).join()).toContain('the machine needs Xcode 26 or newer');
    expect(withPlist({ DTPlatformVersion: '27.0' })).toEqual([]);
    for (const CFBundleURLTypes of [undefined, [{ CFBundleURLSchemes: ['com.example.other'] }]])
      expect(withPlist({ CFBundleURLTypes }).join()).toContain('does not open mirabrilla:// links');
  });

  it('refuses a bundle with the switches of our tests or the pretend shop, and an app without its game', () => {
    expect(check({ script: 'xx__gamexx' }).join()).toContain('contains "__game", the switches with which our tests');
    expect(check({ script: 'sandbox.payments' }).join()).toContain('contains "sandbox.payments", the pretend shop');
    expect(check({ script: null }).join()).toContain('main.jsbundle is missing');
  });

  it('says so when it cannot read an app any more, and does not call it clean', () => {
    expect(check({ code: 'only a door to the real program' }).join()).toContain('shows no RCTLinkingManager in its');
    expect(check({ script: 'packed in a new way' }).join()).toContain('shows no getInitialURL in main.jsbundle');
  });
});

describe('what the project asks of Apple for its signature', () => {
  const PROOF = 'com.apple.developer.devicecheck.appattest-environment';

  it('is the proof for the real server, and nothing else', () => {
    expect(entitlementProblems({ [PROOF]: 'production' }, rules)).toEqual([]);
    for (const wrong of [{}, { [PROOF]: 'development' }]) {
      const problems = entitlementProblems(wrong, rules);
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(`has ${PROOF}`);
    }
    expect(entitlementProblems({ [PROOF]: 'production', 'aps-environment': 'production' }, rules).join()).toContain(
      'asks Apple for aps-environment, and nobody has decided on it',
    );
  });
});
