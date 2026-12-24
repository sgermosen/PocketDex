/** Temporary helper of native-probe.yml: a tiny app that only shows whether the AR engine starts. */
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

writeFileSync('apps/mobile/index.ts', "import './probe.tsx';\n");
writeFileSync(
  'apps/mobile/probe.tsx',
  `import { Viro3DSceneNavigator, ViroAmbientLight, ViroBox, ViroMaterials, ViroScene } from '@reactvision/react-viro';
import { registerRootComponent } from 'expo';
import { Text, View } from 'react-native';

ViroMaterials.createMaterials({ warm: { diffuseColor: '#ff7a4d', lightingModel: 'Lambert' } });
const Scene = () => (
  <ViroScene>
    <ViroAmbientLight color="#ffffff" intensity={900} />
    <ViroBox position={[0, 0, -4]} rotation={[20, 35, 0]} materials={['warm']} />
  </ViroScene>
);
const Probe = () => (
  <View style={{ flex: 1, backgroundColor: '#203060' }}>
    <Viro3DSceneNavigator style={{ flex: 1 }} initialScene={{ scene: Scene }} />
    <Text style={{ position: 'absolute', top: 90, alignSelf: 'center', color: 'white', fontSize: 28 }}>The app runs</Text>
  </View>
);
registerRootComponent(Probe);
`,
);
