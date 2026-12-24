/** Android: tells the system what kind of app this is, and lets every phone install it. */
import type { ConfigPlugin } from 'expo/config-plugins';
import { AndroidConfig, withAndroidManifest, withAndroidStyles } from 'expo/config-plugins';

/**
 * Used when it is there. The AR library demands a gyroscope, and the store would hide the game from every simple phone
 * and tablet without one. "Needed" by one library wins over "not needed" here unless the line says replace.
 */
const NOT_NEEDED = [
  'android.hardware.camera',
  'android.hardware.camera.autofocus',
  'android.hardware.camera.ar',
  'android.hardware.location',
  'android.hardware.location.gps',
  'android.hardware.location.network',
  'android.hardware.sensor.accelerometer',
  'android.hardware.sensor.compass',
  'android.hardware.sensor.gyroscope',
  'android.hardware.sensor.stepcounter',
  'android.hardware.sensor.stepdetector',
];

/** OpenGL ES 3.0. Without it there is no 3D world, so the few phones that lack it should not find the game. */
const NEEDED = { $: { 'android:glEsVersion': '0x00030000', 'android:required': 'true' } };

const optional = (name: string) => ({
  $: { 'android:name': name, 'android:required': 'false' as const, 'tools:replace': 'android:required' },
});

const withKind: ConfigPlugin = (config) =>
  withAndroidManifest(config, (mod) => {
    const { manifest } = AndroidConfig.Manifest.ensureToolsAvailable(mod.modResults);
    // parents see it among the games of their child. Android also lets only games keep their portrait format on tablets
    AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults).$['android:appCategory'] = 'game';
    const others = (manifest['uses-feature'] ?? []).filter(
      ({ $ }) => !NOT_NEEDED.includes($['android:name']) && !$['android:glEsVersion'],
    );
    manifest['uses-feature'] = [NEEDED as (typeof others)[number], ...others, ...NOT_NEEDED.map(optional)];
    return mod;
  });

/** The game paints its own evenings. Dark mode of the phone must neither turn its dialogs dark nor invert its colours. */
const withDaylight: ConfigPlugin = (config) =>
  withAndroidStyles(config, (mod) => {
    const { resources } = mod.modResults;
    resources.$ = { ...resources.$, 'xmlns:tools': 'http://schemas.android.com/tools' };
    const theme = resources.style?.find(({ $ }) => $.name === 'AppTheme');
    if (!theme)
      throw new Error('The project template of Expo has no AppTheme any more: look at plugins/family-game.ts');
    theme.$.parent = 'Theme.AppCompat.Light.NoActionBar';
    theme.item = [
      ...theme.item.filter(({ $ }) => $.name !== 'android:forceDarkAllowed'),
      { $: { name: 'android:forceDarkAllowed', 'tools:targetApi': '29' }, _: 'false' },
    ];
    return mod;
  });

const withFamilyGame: ConfigPlugin = (config) => withDaylight(withKind(config));

export default withFamilyGame;
