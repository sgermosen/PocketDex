import { describe, expect, it } from 'vitest';
import texts from '../../apps/mobile/plugins/texts/en.json' with { type: 'json' };
import rules from '../../apps/mobile/privacy-rules.json' with { type: 'json' };
import { androidProblems, iosProblems } from '../native-privacy.mjs';

const permissions = (...names: string[]) =>
  ['package: com.example.mirabrilla', ...names.map((n) => `uses-permission: name='${n}'`)].join('\n');
const ANDROID = 'http://schemas.android.com/apk/res/android';
const CLEAN = [
  'E: application (line=20)',
  `  A: ${ANDROID}:allowBackup(0x01010280)=false`,
  '  E: meta-data (line=31)',
  `    A: ${ANDROID}:name(0x01010003)="com.reactvision.ViroTelemetryEnabled" (Raw: "com.reactvision.ViroTelemetryEnabled")`,
  `    A: ${ANDROID}:value(0x01010024)=false`,
].join('\n');

describe('privacy check of the Android app', () => {
  const check = (names: string[], manifest = CLEAN, classes = '') =>
    androidProblems({ permissions: permissions(...names), manifest, classes }, rules.android);

  it('accepts what was decided, and the private permission that Android adds to every app', () => {
    expect(
      check(['android.permission.CAMERA', 'com.example.mirabrilla.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION']),
    ).toEqual([]);
  });
  it('refuses microphone, gallery, advertising id and background location', () => {
    const silent = [
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_MEDIA_IMAGES',
      'com.google.android.gms.permission.AD_ID',
      'android.permission.ACCESS_BACKGROUND_LOCATION',
    ];
    expect(check(silent)).toEqual(silent.map((name) => `asks for ${name}`));
  });
  it('finds trackers in the manifest and in the code', () => {
    expect(check([], `${CLEAN}\nandroid:name="com.google.firebase.analytics.Something"`)).toEqual([
      'declares com.google.firebase.analytics',
    ]);
    expect(check([], CLEAN, 'xxLcom/appsflyer/Tracker;xx')).toEqual(['contains com.appsflyer']);
    expect(check([], CLEAN, 'xxLcom/google/mlkit/vision/Scanner;xx')).toEqual(['contains com.google.mlkit']);
  });
  it('refuses the usage report of the AR library, also when nobody mentioned it', () => {
    const silent = check([], CLEAN.split('\n').slice(0, 2).join('\n'));
    const loud = check([], CLEAN.replace('(0x01010024)=false', '(0x01010024)=true'));
    for (const problems of [silent, loud]) {
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain('does not switch off com.reactvision.ViroTelemetryEnabled');
    }
  });
  it('refuses cloud backups of a child’s data and open connections', () => {
    const open = CLEAN.replace('=false', '=true').concat(
      '\n  A: http://schemas.android.com/apk/res/android:usesCleartextTraffic(0x010104ec)=true',
    );
    expect(check([], open)).toEqual([
      'lets the system copy its data to a cloud backup',
      'allows connections without encryption',
    ]);
  });
});

describe('privacy check of the iOS app', () => {
  it('refuses the usage report of the AR library, also when nobody mentioned it', () => {
    for (const plist of [{}, { ViroTelemetryEnabled: true }]) {
      const problems = iosProblems({ plist, frameworks: [] }, rules.ios);
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain('does not switch off ViroTelemetryEnabled');
    }
  });
  it('accepts what was decided', () => {
    const plist = {
      CFBundleName: 'Mirabrilla',
      NSCameraUsageDescription: 'x',
      NSMotionUsageDescription: 'y',
      ViroTelemetryEnabled: false,
    };
    expect(
      iosProblems(
        { plist, frameworks: ['ViroKit.framework', '/System/Library/Frameworks/ARKit.framework/ARKit'] },
        rules.ios,
      ),
    ).toEqual([]);
  });
  it('accepts the texts that the store wants although the game never asks, but only while they say "never"', () => {
    const plist = (text: string) => ({
      NSMicrophoneUsageDescription: text,
      NSPhotoLibraryUsageDescription: 'The game never looks at your photos.',
      ViroTelemetryEnabled: false,
    });
    const check = (text: string) => iosProblems({ plist: plist(text), frameworks: [] }, rules.ios);
    expect(check(texts.microphone)).toEqual([]);
    expect(check('Allow $(PRODUCT_NAME) to use the microphone')).toEqual(['asks for NSMicrophoneUsageDescription']);
  });
  it('refuses microphone, background work and trackers', () => {
    const plist = {
      NSMicrophoneUsageDescription: 'x',
      UIBackgroundModes: ['location'],
      NSAppTransportSecurity: { NSAllowsArbitraryLoads: true },
      ViroTelemetryEnabled: false,
    };
    expect(
      iosProblems({ plist, frameworks: ['/System/Library/Frameworks/AdSupport.framework/AdSupport'] }, rules.ios),
    ).toEqual([
      'asks for NSMicrophoneUsageDescription',
      'works in the background (location)',
      'allows connections without encryption',
      'contains AdSupport',
    ]);
  });
});
