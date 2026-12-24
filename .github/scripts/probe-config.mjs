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
  `import { Viro3DSceneNavigator, ViroAmbientLight, ViroBox, ViroDirectionalLight, ViroMaterials, ViroScene, ViroSkyBox, ViroText } from '@reactvision/react-viro';
import { registerRootComponent } from 'expo';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

ViroMaterials.createMaterials({
  warm: { diffuseColor: '#ff7a4d', lightingModel: 'Lambert' },
  flat: { diffuseColor: '#ffe08a', lightingModel: 'Constant' },
});
const Scene = () => (
  <ViroScene>
    <ViroSkyBox color="#2f8f6b" />
    <ViroAmbientLight color="#ffffff" intensity={400} />
    <ViroDirectionalLight color="#ffffff" intensity={800} direction={[-0.4, -1, -0.6]} />
    <ViroBox position={[-0.7, 0, -4]} rotation={[20, 35, 0]} materials={['warm']} />
    <ViroBox position={[0.7, 0, -4]} rotation={[20, 35, 0]} materials={['flat']} />
    <ViroText text="3D" position={[0, 1.2, -4]} style={{ fontSize: 40, color: '#ffffff', textAlign: 'center' }} />
  </ViroScene>
);
/** Four seconds without 3D, then the plain renderer, after half a minute the one with all effects like in the game. */
const Probe = () => {
  const [step, setStep] = useState(0);
  const [size, setSize] = useState('');
  useEffect(() => {
    const plain = setTimeout(() => setStep(1), 4000);
    const full = setTimeout(() => setStep(2), 40000);
    return () => { clearTimeout(plain); clearTimeout(full); };
  }, []);
  const all = step === 2;
  return (
    <View style={{ flex: 1, backgroundColor: '#203060' }} onLayout={(e) => setSize(Math.round(e.nativeEvent.layout.width) + ' x ' + Math.round(e.nativeEvent.layout.height))}>
      {step > 0 ? (
        <Viro3DSceneNavigator key={step} style={{ flex: 1 }} initialScene={{ scene: Scene }}
          hdrEnabled={all} pbrEnabled={all} bloomEnabled={all} shadowsEnabled={all} multisamplingEnabled={all} />
      ) : null}
      <Text style={{ position: 'absolute', top: 90, alignSelf: 'center', color: 'white', fontSize: 28 }}>
        {['The app runs', 'plain 3D', '3D with all effects'][step] + ', ' + size}
      </Text>
    </View>
  );
};
registerRootComponent(Probe);
`,
);
