/** Temporary helper of native-probe.yml: adds the AR plugin to the first, minimal app configuration. */
import { readFileSync, writeFileSync } from 'node:fs';

const file = 'apps/mobile/app.config.ts';
const text = readFileSync(file, 'utf8');
if (text.includes('react-viro')) {
  console.log('The app configuration already contains the AR plugin.');
} else {
  const plugins = `  plugins: [
    ['@reactvision/react-viro', { telemetry: false, provider: 'none', android: { xRMode: ['AR'] } }],
    ['expo-build-properties', { android: { minSdkVersion: 26 }, ios: { deploymentTarget: '16.4' } }],
  ],
};
export default config;`;
  writeFileSync(file, text.replace(/\};\s*export default config;/, plugins));
}
