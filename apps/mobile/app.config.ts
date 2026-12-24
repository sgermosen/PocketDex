import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Mirabrilla',
  slug: 'mirabrilla',
  version: '0.1.0',
  scheme: 'mirabrilla',
  orientation: 'portrait',
  platforms: ['ios', 'android', 'web'],
  ios: { bundleIdentifier: 'com.example.mirabrilla' },
  android: { package: 'com.example.mirabrilla' },
  web: { bundler: 'metro', output: 'single' },
};
export default config;
