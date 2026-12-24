const { copyHarnessFiles } = require('./scripts/harness-files.cjs');
const { getDefaultConfig } = require('expo/metro-config');

// Watch folders and module paths of the npm workspaces come from Expo's defaults.
const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('glb', 'wasm', 'data');

// The engines of the test harness are copied from node_modules, never committed and never part of a phone build.
if (process.env.EXPO_PUBLIC_HARNESS === '1') copyHarnessFiles();

module.exports = config;
